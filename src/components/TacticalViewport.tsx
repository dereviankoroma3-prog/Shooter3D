import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BoxCollider,
  buildTacticalMap,
  MapId,
  RampCollider,
  resetMapBarrels,
  TacticalMapResult,
} from '../game/map';
import { createMapTextures } from '../game/textures';
import {
  applyCharacterSkinToHands,
  applyWeaponSkins,
  createWeaponViewmodels,
  GrenadeType,
  setWeaponVariantVisibility,
  WEAPON_CONFIGS,
  WeaponSlot,
} from '../game/weapons';
import {
  getWeaponVariant,
  PRIMARY_WEAPONS,
  PrimaryWeaponId,
  PurchasableWeaponId,
  SECONDARY_WEAPONS,
  SecondaryWeaponId,
  WeaponSoundId,
} from '../game/weaponCatalog';
import {
  applyDifficultyToBots,
  createBots,
  evolveBotsAfterRound,
  recordBotNeuralDamage,
  resetBotsForRound,
  SmokeCloud,
  TacticalBot,
  updateBotsCombat,
} from '../game/bots';
import { BotDifficultyId } from '../game/botNeuralNet';
import {
  createRemotePlayerEntity,
  disposeRemotePlayerEntity,
  RemotePlayerEntity,
  syncRemotePlayerSnapshot,
  updateRemotePlayersFrame,
} from '../game/remotePlayers';
import { mpClient } from '../game/multiplayerClient';
import { GameMode, RoomSnapshot, TeamId } from '../game/multiplayerTypes';
import { PlayerLoadout } from '../game/skins';
import { soundFX } from '../game/sound';
import { BuyItemId } from './BuyMenuModal';

export interface HudSnapshot {
  mapId: MapId;
  mode: GameMode;
  team: TeamId;
  slot: WeaponSlot;
  primaryWeapon: PrimaryWeaponId;
  secondaryWeapon: SecondaryWeaponId;
  scoped: boolean;
  reloading: boolean;
  crouching: boolean;
  flyActive: boolean;
  godMode: boolean;
  ammo: Record<1 | 2, { mag: number; reserve: number }>;
  hp: number;
  armor: number;
  money: number;
  heCount: number;
  smokeCount: number;
  flashCount: number;
  kills: number;
  headshots: number;
  damageDealt: number;
  round: number;
  tScore: number;
  ctScore: number;
  roundTime: number;
  bombState: 'idle' | 'planting' | 'planted' | 'exploded' | 'defused';
  bombTimer: number;
  plantProgress: number;
  plantCode: string;
  defuseProgress: number;
  nearPlantedBomb: boolean;
  nearbySite: 'A' | 'B' | null;
  plantedSite: 'A' | 'B' | null;
  botsAlive: number;
  botsTotal: number;
  botDifficulty: BotDifficultyId;
  neuralGen: number;
  tAlive: number;
  ctAlive: number;
  roundBanner: { winner: TeamId; reason: string } | null;
  zone: string;
  crosshairSpread: number;
  activeGrenade: GrenadeType;
  c4Available: boolean;
}

export interface KillFeedItem {
  id: number;
  weapon: string;
  zone: string;
  headshot: boolean;
  killerName?: string;
  targetName?: string;
  killerTeam?: TeamId;
}

interface TacticalViewportProps {
  mapId: MapId;
  gameMode: GameMode;
  loadout: PlayerLoadout;
  room: RoomSnapshot | null;
  localPlayerId: string | null;
  activeSlot: WeaponSlot;
  isModalOpen: boolean;
  flyUnlocked: boolean;
  godModeUnlocked: boolean;
  botDifficulty: BotDifficultyId;
  buyRequest: { item: BuyItemId; token: number } | null;
  onPointerLockChange: (locked: boolean) => void;
  onHudUpdate: (hud: HudSnapshot) => void;
  onHitMarker: (headshot: boolean) => void;
  onKill: (item: KillFeedItem) => void;
  onPlayerHurt: () => void;
  onFlashScreen: (intensity: number) => void;
  onOpenBuyMenu: () => void;
  onToggleScoreboard: (visible: boolean) => void;
  onWebglError: (msg: string) => void;
  lockRequestToken: number;
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

interface TracerEffect {
  line: THREE.Line;
  life: number;
}

interface ParticleEffect {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface BlastParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  startScale: number;
  endScale: number;
  startOpacity: number;
  bounce: boolean;
}

interface ExplosionEffect {
  fireCore: THREE.Mesh;
  fireCoreMat: THREE.MeshBasicMaterial;
  fireOuter: THREE.Mesh;
  fireOuterMat: THREE.MeshBasicMaterial;
  shockRing: THREE.Mesh;
  shockRingMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  age: number;
  duration: number;
  scale: number;
}

interface GrenadeProjectile {
  type: 'he' | 'smoke' | 'flash';
  mesh: THREE.Group;
  vel: THREE.Vector3;
  fuse: number;
  isRemote?: boolean;
}

export function TacticalViewport({
  mapId,
  gameMode,
  loadout,
  room,
  localPlayerId,
  activeSlot,
  isModalOpen,
  flyUnlocked,
  godModeUnlocked,
  botDifficulty,
  buyRequest,
  onPointerLockChange,
  onHudUpdate,
  onHitMarker,
  onKill,
  onPlayerHurt,
  onFlashScreen,
  onOpenBuyMenu,
  onToggleScoreboard,
  onWebglError,
  lockRequestToken,
}: TacticalViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasLockFnRef = useRef<(() => void) | null>(null);
  const slotSetterRef = useRef<((slot: WeaponSlot) => void) | null>(null);
  const mapSwitchFnRef = useRef<((nextMap: MapId) => void) | null>(null);
  const modeSwitchFnRef = useRef<((nextMode: GameMode) => void) | null>(null);
  const skinsUpdateFnRef = useRef<((nextLoadout: PlayerLoadout) => void) | null>(null);
  const roomSyncFnRef = useRef<((nextRoom: RoomSnapshot | null, pid: string | null) => void) | null>(null);
  const buyItemFnRef = useRef<((item: BuyItemId) => void) | null>(null);
  const godModeSyncFnRef = useRef<((enabled: boolean) => void) | null>(null);
  const difficultySyncFnRef = useRef<((next: BotDifficultyId) => void) | null>(null);

  const modalOpenRef = useRef(isModalOpen);
  modalOpenRef.current = isModalOpen;

  const flyUnlockedRef = useRef(flyUnlocked);
  flyUnlockedRef.current = flyUnlocked;

  const godModeUnlockedRef = useRef(godModeUnlocked);
  godModeUnlockedRef.current = godModeUnlocked;

  const botDifficultyRef = useRef<BotDifficultyId>(botDifficulty);
  botDifficultyRef.current = botDifficulty;

  const gameModeRef = useRef<GameMode>(gameMode);
  gameModeRef.current = gameMode;

  const localPlayerIdRef = useRef<string | null>(localPlayerId);
  localPlayerIdRef.current = localPlayerId;

  const latestRoomRef = useRef<RoomSnapshot | null>(room);
  latestRoomRef.current = room;

  const callbacksRef = useRef({
    onPointerLockChange,
    onHudUpdate,
    onHitMarker,
    onKill,
    onPlayerHurt,
    onFlashScreen,
    onOpenBuyMenu,
    onToggleScoreboard,
    onWebglError,
  });
  callbacksRef.current = {
    onPointerLockChange,
    onHudUpdate,
    onHitMarker,
    onKill,
    onPlayerHurt,
    onFlashScreen,
    onOpenBuyMenu,
    onToggleScoreboard,
    onWebglError,
  };

  useEffect(() => {
    slotSetterRef.current?.(activeSlot);
  }, [activeSlot]);

  useEffect(() => {
    mapSwitchFnRef.current?.(mapId);
  }, [mapId]);

  useEffect(() => {
    modeSwitchFnRef.current?.(gameMode);
  }, [gameMode]);

  useEffect(() => {
    skinsUpdateFnRef.current?.(loadout);
  }, [loadout]);

  useEffect(() => {
    roomSyncFnRef.current?.(room, localPlayerId);
  }, [room, localPlayerId]);

  useEffect(() => {
    if (buyRequest) {
      buyItemFnRef.current?.(buyRequest.item);
    }
  }, [buyRequest]);

  useEffect(() => {
    godModeSyncFnRef.current?.(godModeUnlocked);
  }, [godModeUnlocked]);

  useEffect(() => {
    difficultySyncFnRef.current?.(botDifficulty);
  }, [botDifficulty]);

  useEffect(() => {
    if (lockRequestToken > 0 && !isModalOpen) {
      canvasLockFnRef.current?.();
    }
  }, [lockRequestToken, isModalOpen]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      callbacksRef.current.onWebglError('WebGL недоступний у цьому браузері.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      callbacksRef.current.onWebglError('Контекст WebGL тимчасово втрачено.');
    };
    const handleContextRestored = () => {
      callbacksRef.current.onWebglError('');
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      76,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.08,
      450,
    );
    scene.add(camera);

    const hemiLight = new THREE.HemisphereLight(0xaad4f5, 0xa88659, 0.78);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d4, 2.15);
    sunLight.position.set(55, 95, -45);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 260;
    const d = 96;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xbcd9f7, 0.55);
    rimLight.position.set(-25, 18, 30);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createMapTextures(maxAniso);

    const viewmodels = createWeaponViewmodels(isSoftwareGl);
    let activePrimary: PrimaryWeaponId = 'aw9';
    let activeSecondary: SecondaryWeaponId = 'p226';
    setWeaponVariantVisibility(viewmodels, activePrimary, activeSecondary);
    applyWeaponSkins(viewmodels, loadout.weaponSkins);
    applyCharacterSkinToHands(viewmodels, loadout.characterSkin);
    camera.add(viewmodels.root);

    skinsUpdateFnRef.current = (nextLoadout: PlayerLoadout) => {
      applyWeaponSkins(viewmodels, nextLoadout.weaponSkins);
      applyCharacterSkinToHands(viewmodels, nextLoadout.characterSkin);
    };

    // C4 Bomb 3D Mesh (shown on ground when planted)
    const c4Group = new THREE.Group();
    const c4Body = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.11, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x3f4338, roughness: 0.7, metalness: 0.2 }),
    );
    c4Body.position.y = 0.055;
    c4Group.add(c4Body);
    const c4LedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const c4Led = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), c4LedMat);
    c4Led.position.set(0.06, 0.12, 0.02);
    c4Group.add(c4Led);
    c4Group.visible = false;
    scene.add(c4Group);

    // Shared small geometries/materials
    const sparkGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
    const sparkSandMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const sparkBloodMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const shellGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.042, 6);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, roughness: 0.25, metalness: 0.9 });
    const grenadeCanisterGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.125, 10);
    const grenadeBandGeo = new THREE.CylinderGeometry(0.047, 0.047, 0.025, 10);
    const grenadeCapGeo = new THREE.CylinderGeometry(0.02, 0.022, 0.03, 8);
    const explosionCoreGeo = new THREE.SphereGeometry(1, 16, 12);
    const shockRingGeo = new THREE.RingGeometry(0.68, 1.0, 32);
    const scorchGeo = new THREE.CircleGeometry(1, 24);
    const debrisGeo = new THREE.DodecahedronGeometry(0.085, 0);
    const emberGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const blastSmokeGeo = new THREE.DodecahedronGeometry(0.45, 1);

    const scorchTex = (() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      grad.addColorStop(0, 'rgba(12, 10, 9, 0.92)');
      grad.addColorStop(0.45, 'rgba(28, 25, 23, 0.68)');
      grad.addColorStop(0.78, 'rgba(41, 37, 36, 0.25)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();

    const smokePuffGeo = new THREE.SphereGeometry(1.5, 12, 10);
    const smokePuffMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    });

    // Dynamic map, bots & multiplayer remote players state
    let currentMapId: MapId = mapId;
    let currentMode: GameMode = gameMode;
    let localTeam: TeamId = 'T';
    let tacticalMap: TacticalMapResult;
    let bots: TacticalBot[] = [];
    let allHitMeshes: THREE.Mesh[] = [];
    const remotePlayers = new Map<string, RemotePlayerEntity>();
    let netSyncAccum = 0;

    // Player & CS2 Match State
    const playerPos = new THREE.Vector3(0, 0, -64);
    const playerVel = new THREE.Vector3(0, 0, 0);
    const STAND_EYE = 1.68;
    const CROUCH_EYE = 1.12;
    let currentEyeHeight = STAND_EYE;
    const PLAYER_RADIUS = 0.42;
    const GRAVITY = 22.0;
    const JUMP_VEL = 7.8;

    let yaw = Math.PI;
    let pitch = 0;
    let cameraRoll = 0;
    let grounded = true;
    let isCrouching = false;
    let flyActive = false;
    let godModeActive = godModeUnlockedRef.current;

    let pointerLockGraceFrames = 0;
    let pointerLockTimestamp = 0;
    let swayTargetX = 0;
    let swayTargetY = 0;
    let swayX = 0;
    let swayY = 0;

    let currentSlot: WeaponSlot = activeSlot;
    let activeGrenade: GrenadeType = 'he';
    let isScoped = false;
    let isReloading = false;
    let reloadElapsed = 0;
    let reloadDuration = 1;
    let fireCooldown = 0;
    let mousePrimaryHeld = false;

    let equipAnim = 1.0;
    let recoilPitch = 0;
    let recoilYaw = 0;
    let recoilZ = 0;
    let recoilRotX = 0;
    let boltCycleTimer = 0;
    let slideBlowback = 0;
    let knifeAnimTimer = 0;
    let knifeAnimDuration = 0.36;
    let knifeHeavyMode = false;
    let grenadeThrowTimer = 0;
    let explosionShake = 0;
    let flashTimer = 0;
    let walkBobTime = 0;
    let idleTime = 0;
    let shellEjectedForShot = true;

    // CS2 Round & Economy State
    let hp = 100;
    let armor = 100;
    let money = 1600;
    let heCount = 1;
    let smokeCount = 1;
    let flashCount = 1;
    let kills = 0;
    let headshots = 0;
    let damageDealt = 0;
    let round = 1;
    let tScore = 0;
    let ctScore = 0;
    let roundTime = 105;
    const C4_CODE = '7355608';
    let bombState: 'idle' | 'planting' | 'planted' | 'exploded' | 'defused' = 'idle';
    let bombTimer = 40;
    let bombBeepAccum = 0;
    let plantProgress = 0;
    let plantCode = '';
    let lastPlantDigitCount = 0;
    let prePlantSlot: WeaponSlot | null = null;
    let defuseProgress = 0;
    let plantedSite: 'A' | 'B' | null = null;
    let plantedWorldPos: THREE.Vector3 | null = null;
    let roundBanner: { winner: TeamId; reason: string } | null = null;
    let roundEndCooldown = 0;
    let killIdSeq = 1;
    let currentZone = 'База T';
    let hudSyncAccum = 0;
    let currentSpread = 0;
    const barrelTimers: number[] = [];

    const ammoState: Record<1 | 2, { mag: number; reserve: number }> = {
      1: { mag: PRIMARY_WEAPONS[activePrimary].magSize, reserve: PRIMARY_WEAPONS[activePrimary].reserveStart },
      2: { mag: SECONDARY_WEAPONS[activeSecondary].magSize, reserve: SECONDARY_WEAPONS[activeSecondary].reserveStart },
    };

    const playVariantSound = (sound: WeaponSoundId) => {
      switch (sound) {
        case 'sniper':
          soundFX.playSniperShot();
          break;
        case 'rifle':
          soundFX.playRifleShot();
          break;
        case 'silenced':
          soundFX.playSilencedShot();
          break;
        case 'smg':
          soundFX.playSMGShot();
          break;
        case 'shotgun':
          soundFX.playShotgunShot();
          break;
        case 'lmg':
          soundFX.playLmgShot();
          break;
        case 'deagle':
          soundFX.playDeagleShot();
          break;
        case 'pistol':
        default:
          soundFX.playPistolShot();
          break;
      }
    };

    const hideAllVariantFlashes = () => {
      (Object.keys(viewmodels.variantFlashes.primary) as PrimaryWeaponId[]).forEach((id) => {
        viewmodels.variantFlashes.primary[id].visible = false;
      });
      (Object.keys(viewmodels.variantFlashes.secondary) as SecondaryWeaponId[]).forEach((id) => {
        viewmodels.variantFlashes.secondary[id].visible = false;
      });
    };

    const tracers: TracerEffect[] = [];
    const particles: ParticleEffect[] = [];
    const blastParticles: BlastParticle[] = [];
    const explosions: ExplosionEffect[] = [];
    const scorchMarks: THREE.Mesh[] = [];
    const grenades: GrenadeProjectile[] = [];
    const smokeClouds: SmokeCloud[] = [];
    const raycaster = new THREE.Raycaster();
    const keys: Record<string, boolean> = {};

    const disposeObjectMaterials = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    };

    const clearRoundObjects = () => {
      barrelTimers.forEach((tid) => clearTimeout(tid));
      barrelTimers.length = 0;
      tracers.forEach((t) => {
        scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
      });
      tracers.length = 0;
      grenades.forEach((g) => {
        scene.remove(g.mesh);
        disposeObjectMaterials(g.mesh);
      });
      grenades.length = 0;
      explosions.forEach((ex) => {
        scene.remove(ex.fireCore);
        scene.remove(ex.fireOuter);
        scene.remove(ex.shockRing);
        scene.remove(ex.light);
        ex.fireCoreMat.dispose();
        ex.fireOuterMat.dispose();
        ex.shockRingMat.dispose();
      });
      explosions.length = 0;
      blastParticles.forEach((bp) => {
        scene.remove(bp.mesh);
        bp.mat.dispose();
      });
      blastParticles.length = 0;
      scorchMarks.forEach((sm) => {
        scene.remove(sm);
        (sm.material as THREE.Material).dispose();
      });
      scorchMarks.length = 0;
      smokeClouds.forEach((s) => scene.remove(s.mesh));
      smokeClouds.length = 0;
      c4Group.visible = false;
      if (tacticalMap) {
        resetMapBarrels(tacticalMap.barrels);
      }
    };

    const resetRound = (fullMatchReset = false) => {
      clearRoundObjects();
      if (fullMatchReset) {
        round = 1;
        tScore = 0;
        ctScore = 0;
        money = 1600;
        kills = 0;
        headshots = 0;
        damageDealt = 0;
        armor = 100;
        heCount = 1;
        smokeCount = 1;
        flashCount = 1;
      }
      hp = 100;
      roundTime = 105;
      bombState = 'idle';
      bombTimer = 40;
      bombBeepAccum = 0;
      plantProgress = 0;
      plantCode = '';
      lastPlantDigitCount = 0;
      prePlantSlot = null;
      viewmodels.parts.updateC4Display('', false);
      defuseProgress = 0;
      plantedSite = null;
      plantedWorldPos = null;
      roundBanner = null;
      roundEndCooldown = 0;
      isReloading = false;
      reloadElapsed = 0;
      ammoState[1] = { mag: PRIMARY_WEAPONS[activePrimary].magSize, reserve: PRIMARY_WEAPONS[activePrimary].reserveStart };
      ammoState[2] = { mag: SECONDARY_WEAPONS[activeSecondary].magSize, reserve: SECONDARY_WEAPONS[activeSecondary].reserveStart };
      playerPos.copy(tacticalMap.playerSpawn);
      playerVel.set(0, 0, 0);
      yaw = Math.PI;
      pitch = 0;
      if (currentMode === 'training') {
        resetBotsForRound(bots, botDifficultyRef.current);
      } else {
        bots.forEach((b) => {
          b.alive = false;
          b.dying = false;
          b.group.visible = false;
        });
      }
      soundFX.playRoundChime(true);
    };

    const loadMap = (nextId: MapId) => {
      // Dispose old map & bots if present
      if (tacticalMap) {
        scene.remove(tacticalMap.group);
        tacticalMap.group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry?.dispose();
            if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
            else m.material?.dispose();
          }
        });
      }
      bots.forEach((b) => {
        scene.remove(b.group);
        b.torsoMat.dispose();
        b.headMat.dispose();
        b.visorMat.dispose();
      });

      currentMapId = nextId;
      tacticalMap = buildTacticalMap(nextId, textures);
      scene.add(tacticalMap.group);

      const atm = tacticalMap.atmosphere;
      scene.background = new THREE.Color(atm.skyColor);
      scene.fog = new THREE.FogExp2(atm.fogColor, atm.fogDensity);
      sunLight.color.setHex(atm.sunColor);
      sunLight.intensity = atm.sunIntensity;
      hemiLight.color.setHex(atm.hemiSky);
      hemiLight.groundColor.setHex(atm.hemiGround);

      const builtBots = createBots(scene, tacticalMap.botSpawns, botDifficultyRef.current);
      bots = builtBots.bots;
      allHitMeshes = builtBots.allHitMeshes;

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      resetRound(true);
    };

    loadMap(mapId);
    mapSwitchFnRef.current = (nextMap) => {
      if (nextMap !== currentMapId) {
        loadMap(nextMap);
        pushHud();
      }
    };

    const clearRemotePlayers = () => {
      for (const rp of remotePlayers.values()) {
        disposeRemotePlayerEntity(scene, rp);
      }
      remotePlayers.clear();
    };

    const applyRoomSnapshot = (nextRoom: RoomSnapshot | null, pid: string | null) => {
      if (currentMode !== 'match' || !nextRoom) {
        clearRemotePlayers();
        return;
      }

      if (nextRoom.mapId !== currentMapId) {
        loadMap(nextRoom.mapId);
      }

      round = nextRoom.round;
      tScore = nextRoom.tScore;
      ctScore = nextRoom.ctScore;
      roundTime = nextRoom.roundTime;
      bombState = nextRoom.bombState;
      bombTimer = nextRoom.bombTimer;
      plantedSite = nextRoom.plantedSite;
      if (nextRoom.plantedPos) {
        plantedWorldPos = new THREE.Vector3(nextRoom.plantedPos.x, nextRoom.plantedPos.y, nextRoom.plantedPos.z);
        c4Group.position.copy(plantedWorldPos);
        c4Group.visible = nextRoom.bombState === 'planted';
      } else {
        plantedWorldPos = null;
        c4Group.visible = false;
      }
      roundBanner = nextRoom.roundBanner;
      if (Array.isArray(nextRoom.explodedBarrels)) {
        const explodedSet = new Set(nextRoom.explodedBarrels);
        tacticalMap.barrels.forEach((b) => {
          if (explodedSet.has(b.id) && !b.exploded) {
            b.exploded = true;
            b.group.visible = false;
            b.group.traverse((c) => {
              c.visible = false;
            });
            b.collider.minY = -999;
            b.collider.maxY = -998;
          }
        });
      }

      const seenIds = new Set<string>();
      for (const p of nextRoom.players) {
        if (pid && p.id === pid) {
          const teamChanged = localTeam !== p.team;
          localTeam = p.team;
          hp = godModeUnlockedRef.current && godModeActive ? 100 : p.hp;
          armor = p.armor;
          kills = p.kills;
          headshots = p.headshots;
          damageDealt = p.damageDealt;
          if (teamChanged) {
            playerPos.set(p.x, p.y, p.z);
            playerVel.set(0, 0, 0);
            yaw = p.yaw;
            pitch = p.pitch;
          }
          continue;
        }
        seenIds.add(p.id);
        const existing = remotePlayers.get(p.id);
        if (existing) {
          syncRemotePlayerSnapshot(existing, p);
        } else {
          remotePlayers.set(p.id, createRemotePlayerEntity(scene, p));
        }
      }

      for (const [id, entity] of remotePlayers.entries()) {
        if (!seenIds.has(id)) {
          disposeRemotePlayerEntity(scene, entity);
          remotePlayers.delete(id);
        }
      }
    };

    roomSyncFnRef.current = (nextRoom, pid) => {
      applyRoomSnapshot(nextRoom, pid);
      pushHud();
    };

    godModeSyncFnRef.current = (enabled) => {
      godModeActive = enabled;
      if (enabled && hp > 0 && hp < 100) {
        hp = 100;
      }
      pushHud();
    };

    difficultySyncFnRef.current = (nextDiff) => {
      applyDifficultyToBots(bots, nextDiff);
      if (currentMode === 'training') {
        resetRound(true);
      }
      pushHud();
    };

    modeSwitchFnRef.current = (nextMode) => {
      if (nextMode === currentMode) return;
      currentMode = nextMode;
      if (nextMode === 'training') {
        localTeam = 'T';
        clearRemotePlayers();
        resetRound(true);
      } else {
        clearRoundObjects();
        bots.forEach((b) => {
          b.alive = false;
          b.dying = false;
          b.group.visible = false;
        });
        applyRoomSnapshot(latestRoomRef.current, localPlayerIdRef.current);
      }
      pushHud();
    };

    const unsubscribeMpEvents = mpClient.subscribeEvents((msg) => {
      if (gameModeRef.current !== 'match') return;

      if (msg.type === 'room:joined') {
        applyRoomSnapshot(msg.room, msg.playerId);
        const me = msg.room.players.find((p) => p.id === msg.playerId);
        if (me) {
          playerPos.set(me.x, me.y, me.z);
          playerVel.set(0, 0, 0);
          yaw = me.yaw;
          pitch = me.pitch;
        }
        pushHud();
      } else if (msg.type === 'room:state') {
        applyRoomSnapshot(msg.room, localPlayerIdRef.current);
        pushHud();
      } else if (msg.type === 'round:reset') {
        clearRoundObjects();
        applyRoomSnapshot(msg.room, localPlayerIdRef.current);
        const me = msg.room.players.find((p) => p.id === localPlayerIdRef.current);
        if (me) {
          playerPos.set(me.x, me.y, me.z);
          playerVel.set(0, 0, 0);
          yaw = me.yaw;
          pitch = 0;
        }
        isReloading = false;
        reloadElapsed = 0;
        plantProgress = 0;
        plantCode = '';
        lastPlantDigitCount = 0;
        prePlantSlot = null;
        viewmodels.parts.updateC4Display('', false);
        defuseProgress = 0;
        ammoState[1] = { mag: PRIMARY_WEAPONS[activePrimary].magSize, reserve: PRIMARY_WEAPONS[activePrimary].reserveStart };
        ammoState[2] = { mag: SECONDARY_WEAPONS[activeSecondary].magSize, reserve: SECONDARY_WEAPONS[activeSecondary].reserveStart };
        soundFX.playRoundChime(true);
        pushHud();
      } else if (msg.type === 'bomb:exploded') {
        if (msg.room.plantedPos) {
          spawnExplosion(
            new THREE.Vector3(msg.room.plantedPos.x, msg.room.plantedPos.y, msg.room.plantedPos.z),
            1.85,
          );
        } else {
          soundFX.playExplosion(0);
        }
        applyRoomSnapshot(msg.room, localPlayerIdRef.current);
        pushHud();
      } else if (msg.type === 'player:moved') {
        const rp = remotePlayers.get(msg.playerId);
        if (rp) {
          rp.targetPos.set(msg.x, msg.y, msg.z);
          rp.targetYaw = msg.yaw + Math.PI;
          rp.targetPitch = msg.pitch;
          rp.crouching = msg.crouching;
          rp.slot = msg.slot;
          rp.weaponGroups[1].visible = msg.slot === 1;
          rp.weaponGroups[2].visible = msg.slot === 2;
          rp.weaponGroups[3].visible = msg.slot === 3;
          rp.weaponGroups[4].visible = msg.slot === 4;
          rp.weaponGroups[5].visible = msg.slot === 5;
        }
      } else if (msg.type === 'player:shot') {
        const rp = remotePlayers.get(msg.playerId);
        if (rp && msg.slot !== 3) {
          rp.muzzleFlash.visible = true;
          rp.muzzleTimer = 0.06;
        }
        if (msg.slot === 1) soundFX.playSniperShot();
        else if (msg.slot === 2) soundFX.playPistolShot(0.55);
        else soundFX.playKnifeSlash(false);

        if (msg.slot !== 3) {
          spawnTracer(
            new THREE.Vector3(msg.origin.x, msg.origin.y, msg.origin.z),
            new THREE.Vector3(msg.target.x, msg.target.y, msg.target.z),
            rp?.team === 'T' ? 0xfbbf24 : 0x60a5fa,
            msg.slot === 1 ? 0.16 : 0.09,
          );
        }
      } else if (msg.type === 'player:damaged') {
        if (msg.targetId === localPlayerIdRef.current) {
          if (godModeUnlockedRef.current && godModeActive) {
            hp = 100;
            pushHud();
            return;
          }
          hp = msg.hp;
          armor = msg.armor;
          soundFX.playPlayerHurt();
          callbacksRef.current.onPlayerHurt();
          pushHud();
        } else {
          const rp = remotePlayers.get(msg.targetId);
          if (rp) {
            rp.flashTimer = 0.12;
            rp.torsoMat.emissive.setHex(0xffffff);
            rp.headMat.emissive.setHex(0xffffff);
          }
        }
      } else if (msg.type === 'player:killed') {
        if (msg.targetId === localPlayerIdRef.current && godModeUnlockedRef.current && godModeActive) {
          hp = 100;
          pushHud();
          return;
        }
        callbacksRef.current.onKill({
          id: killIdSeq++,
          weapon: msg.weapon,
          zone: msg.zone,
          headshot: msg.headshot,
          killerName: msg.attackerName,
          targetName: msg.targetName,
          killerTeam: msg.attackerTeam,
        });
        if (msg.targetId === localPlayerIdRef.current) {
          hp = 0;
          setScoped(false);
          soundFX.playPlayerHurt();
          callbacksRef.current.onPlayerHurt();
        } else {
          const rp = remotePlayers.get(msg.targetId);
          if (rp) {
            rp.alive = false;
            rp.dying = true;
            rp.deathTimer = 0;
          }
        }
        pushHud();
      } else if (msg.type === 'grenade:spawned') {
        const mesh = createGrenadeMesh(msg.grenadeType);
        mesh.position.set(msg.origin.x, msg.origin.y, msg.origin.z);
        scene.add(mesh);
        grenades.push({
          type: msg.grenadeType,
          mesh,
          vel: new THREE.Vector3(msg.vel.x, msg.vel.y, msg.vel.z),
          fuse: msg.grenadeType === 'flash' ? 1.1 : msg.grenadeType === 'smoke' ? 1.35 : 1.55,
          isRemote: true,
        });
      } else if (msg.type === 'barrel:exploded') {
        const b = tacticalMap.barrels.find((item) => item.id === msg.barrelId);
        if (b && !b.exploded) {
          b.exploded = true;
          b.group.visible = false;
          b.group.traverse((c) => {
            c.visible = false;
          });
          b.collider.minY = -999;
          b.collider.maxY = -998;
          spawnExplosion(b.position, 1.35);
        }
      }
    });

    const getNearbySite = (): 'A' | 'B' | null => {
      const sA = tacticalMap.siteZones.A;
      const sB = tacticalMap.siteZones.B;
      const dA = Math.hypot(playerPos.x - sA.x, playerPos.z - sA.z);
      if (dA <= sA.radius && Math.abs(playerPos.y - sA.y) < 1.8) return 'A';
      const dB = Math.hypot(playerPos.x - sB.x, playerPos.z - sB.z);
      if (dB <= sB.radius && Math.abs(playerPos.y - sB.y) < 1.8) return 'B';
      return null;
    };

    const isNearPlantedBomb = (): boolean => {
      if (bombState !== 'planted' || !plantedWorldPos) return false;
      return playerPos.distanceTo(plantedWorldPos) <= 3.2;
    };

    const pushHud = () => {
      const botsAlive = bots.filter((b) => b.alive).length;
      let tAlive = localTeam === 'T' && hp > 0 ? 1 : 0;
      let ctAlive = localTeam === 'CT' && hp > 0 ? 1 : 0;
      if (currentMode === 'match') {
        for (const rp of remotePlayers.values()) {
          if (rp.alive) {
            if (rp.team === 'T') tAlive += 1;
            else ctAlive += 1;
          }
        }
      } else {
        ctAlive = botsAlive;
      }
      callbacksRef.current.onHudUpdate({
        mapId: currentMapId,
        mode: currentMode,
        team: localTeam,
        slot: currentSlot,
        primaryWeapon: activePrimary,
        secondaryWeapon: activeSecondary,
        scoped: isScoped,
        reloading: isReloading,
        crouching: isCrouching,
        flyActive: Boolean(flyUnlockedRef.current && flyActive),
        godMode: Boolean(godModeUnlockedRef.current && godModeActive),
        ammo: {
          1: { ...ammoState[1] },
          2: { ...ammoState[2] },
        },
        hp: godModeUnlockedRef.current && godModeActive ? 100 : hp,
        armor,
        money,
        heCount,
        smokeCount,
        flashCount,
        kills,
        headshots,
        damageDealt,
        round,
        tScore,
        ctScore,
        roundTime,
        bombState,
        bombTimer,
        plantProgress,
        plantCode,
        defuseProgress,
        nearPlantedBomb: isNearPlantedBomb(),
        nearbySite: getNearbySite(),
        plantedSite,
        botsAlive,
        botsTotal: bots.length,
        botDifficulty: botDifficultyRef.current,
        neuralGen: bots.length > 0 ? bots[0].brain.generation : 1,
        tAlive,
        ctAlive,
        roundBanner,
        zone: currentZone,
        crosshairSpread: currentSpread,
        activeGrenade,
        c4Available: localTeam === 'T' ? bombState !== 'planted' && bombState !== 'exploded' : true,
      });
    };

    const getOwnedGrenadeCount = () => heCount + smokeCount + flashCount;

    const getGrenadeCountByType = (t: GrenadeType) =>
      t === 'he' ? heCount : t === 'smoke' ? smokeCount : flashCount;

    const ensureValidActiveGrenade = () => {
      if (getGrenadeCountByType(activeGrenade) > 0) return;
      const order: GrenadeType[] = ['he', 'smoke', 'flash'];
      const found = order.find((t) => getGrenadeCountByType(t) > 0);
      if (found) activeGrenade = found;
    };

    const syncSlotItemVisibility = () => {
      const c4AvailableNow =
        localTeam === 'T'
          ? bombState !== 'planted' && bombState !== 'exploded'
          : true;
      viewmodels.models[1].visible = currentSlot === 1 && !isScoped;
      viewmodels.models[2].visible = currentSlot === 2;
      viewmodels.models[3].visible = currentSlot === 3;
      viewmodels.models[4].visible = currentSlot === 4 && c4AvailableNow;
      viewmodels.models[5].visible = currentSlot === 5 && getOwnedGrenadeCount() > 0;

      viewmodels.parts.c4Pack.visible =
        localTeam === 'T' && bombState !== 'planted' && bombState !== 'exploded';
      viewmodels.parts.defuseKit.visible = localTeam === 'CT';

      viewmodels.parts.grenadeVariants.he.visible = activeGrenade === 'he';
      viewmodels.parts.grenadeVariants.smoke.visible = activeGrenade === 'smoke';
      viewmodels.parts.grenadeVariants.flash.visible = activeGrenade === 'flash';
    };

    const cycleActiveGrenade = () => {
      const order: GrenadeType[] = ['he', 'smoke', 'flash'];
      const startIdx = order.indexOf(activeGrenade);
      for (let i = 1; i <= order.length; i++) {
        const candidate = order[(startIdx + i) % order.length];
        if (getGrenadeCountByType(candidate) > 0) {
          if (candidate !== activeGrenade) {
            activeGrenade = candidate;
            equipAnim = 0.65;
            syncSlotItemVisibility();
            soundFX.playMechanicalClick(980, 0.06);
            pushHud();
          }
          return;
        }
      }
    };

    syncSlotItemVisibility();

    buyItemFnRef.current = (item: BuyItemId) => {
      if (item.startsWith('weapon:')) {
        const weaponId = item.slice('weapon:'.length) as PurchasableWeaponId;
        if (weaponId in PRIMARY_WEAPONS) {
          const pid = weaponId as PrimaryWeaponId;
          const spec = PRIMARY_WEAPONS[pid];
          if (pid === activePrimary) return;
          if (spec.price > 0 && money < spec.price) return;
          money -= spec.price;
          activePrimary = pid;
          ammoState[1] = { mag: spec.magSize, reserve: spec.reserveStart };
          setWeaponVariantVisibility(viewmodels, activePrimary, activeSecondary);
          currentSlot = 1;
          isReloading = false;
          reloadElapsed = 0;
          boltCycleTimer = 0;
          equipAnim = 0.85;
          isScoped = false;
        } else if (weaponId in SECONDARY_WEAPONS) {
          const sid = weaponId as SecondaryWeaponId;
          const spec = SECONDARY_WEAPONS[sid];
          if (sid === activeSecondary) return;
          if (spec.price > 0 && money < spec.price) return;
          money -= spec.price;
          activeSecondary = sid;
          ammoState[2] = { mag: spec.magSize, reserve: spec.reserveStart };
          setWeaponVariantVisibility(viewmodels, activePrimary, activeSecondary);
          currentSlot = 2;
          isReloading = false;
          reloadElapsed = 0;
          equipAnim = 0.8;
          isScoped = false;
        } else {
          return;
        }
      } else if (item === 'armor' && money >= 1000 && armor < 100) {
        money -= 1000;
        armor = 100;
      } else if (item === 'he' && money >= 300 && heCount < 1) {
        money -= 300;
        heCount += 1;
      } else if (item === 'smoke' && money >= 300 && smokeCount < 1) {
        money -= 300;
        smokeCount += 1;
      } else if (item === 'flash' && money >= 200 && flashCount < 2) {
        money -= 200;
        flashCount += 1;
      } else if (item === 'ammo' && money >= 150) {
        money -= 150;
        ammoState[1] = { mag: PRIMARY_WEAPONS[activePrimary].magSize, reserve: PRIMARY_WEAPONS[activePrimary].reserveStart };
        ammoState[2] = { mag: SECONDARY_WEAPONS[activeSecondary].magSize, reserve: SECONDARY_WEAPONS[activeSecondary].reserveStart };
      } else {
        return;
      }
      ensureValidActiveGrenade();
      syncSlotItemVisibility();
      soundFX.playMechanicalClick(1240, 0.1);
      pushHud();
    };

    const finishRound = (winner: 'T' | 'CT', reason: string) => {
      if (roundBanner) return;
      roundBanner = { winner, reason };
      roundEndCooldown = 3.2;
      if (winner === 'T') {
        tScore += 1;
        money = Math.min(16000, money + 3250);
      } else {
        ctScore += 1;
        money = Math.min(16000, money + 1900);
      }
      if (currentMode === 'training' && bots.length > 0) {
        evolveBotsAfterRound(bots, winner === 'CT', botDifficultyRef.current);
      }
      soundFX.playRoundChime(winner === 'T');
      pushHud();
    };

    const setScoped = (next: boolean) => {
      const canScope = currentSlot === 1 && PRIMARY_WEAPONS[activePrimary].canScope;
      const target = next && canScope && !isReloading;
      if (target === isScoped) return;
      isScoped = target;
      syncSlotItemVisibility();
      soundFX.playScope();
      pushHud();
    };

    const switchSlot = (slot: WeaponSlot) => {
      if (slot === currentSlot) {
        if (slot === 5) cycleActiveGrenade();
        return;
      }
      if (slot === 5) {
        ensureValidActiveGrenade();
      }
      currentSlot = slot;
      isReloading = false;
      reloadElapsed = 0;
      boltCycleTimer = 0;
      knifeAnimTimer = 0;
      grenadeThrowTimer = 0;
      equipAnim = 1.0;
      setScoped(false);
      syncSlotItemVisibility();
      soundFX.playMechanicalClick(slot === 3 ? 1350 : slot === 4 ? 760 : 920, 0.08);
      pushHud();
    };
    slotSetterRef.current = switchSlot;

    const startReload = () => {
      if ((currentSlot !== 1 && currentSlot !== 2) || isReloading) return;
      const variant = getWeaponVariant(currentSlot, activePrimary, activeSecondary);
      const st = ammoState[currentSlot];
      const magSize = variant ? variant.magSize : WEAPON_CONFIGS[currentSlot].magSize;
      const reloadTime = variant ? variant.reloadTime : WEAPON_CONFIGS[currentSlot].reloadTime;
      if (st.mag >= magSize || st.reserve <= 0) return;
      setScoped(false);
      isReloading = true;
      reloadElapsed = 0;
      reloadDuration = reloadTime;
      soundFX.playReload();
      pushHud();
    };

    const spawnTracer = (start: THREE.Vector3, end: THREE.Vector3, colorHex = 0xffe49e, life = 0.14) => {
      const geom = new THREE.BufferGeometry().setFromPoints([start, end]);
      const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
      const line = new THREE.Line(geom, mat);
      scene.add(line);
      tracers.push({ line, life });
    };

    const spawnImpactSparks = (point: THREE.Vector3, normal: THREE.Vector3, isBlood: boolean) => {
      const count = isBlood ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(sparkGeo, isBlood ? sparkBloodMat : sparkSandMat);
        mesh.position.copy(point);
        const speed = 2.2 + Math.random() * 3.8;
        const vel = new THREE.Vector3(
          normal.x * speed + (Math.random() - 0.5) * 3.0,
          normal.y * speed + Math.random() * 2.5 + 0.8,
          normal.z * speed + (Math.random() - 0.5) * 3.0,
        );
        scene.add(mesh);
        particles.push({
          mesh,
          vel,
          rotVel: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
          life: 0.28 + Math.random() * 0.15,
          maxLife: 0.43,
          gravity: 12.0,
        });
      }
    };

    const ejectBrassShell = () => {
      const mesh = new THREE.Mesh(shellGeo, shellMat);
      _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      mesh.position
        .copy(camera.position)
        .addScaledVector(_forward, 0.45)
        .addScaledVector(_right, 0.26)
        .add(new THREE.Vector3(0, -0.14, 0));
      mesh.rotation.set(Math.random() * 3, yaw, Math.random() * 3);

      const vel = _right
        .clone()
        .multiplyScalar(2.4 + Math.random() * 0.8)
        .add(new THREE.Vector3(0, 1.9 + Math.random() * 0.5, 0))
        .addScaledVector(_forward, (Math.random() - 0.5) * 0.6);

      scene.add(mesh);
      particles.push({
        mesh,
        vel,
        rotVel: new THREE.Vector3(14, 18, 12),
        life: 0.7,
        maxLife: 0.7,
        gravity: 15.0,
      });
    };

    const createGrenadeMesh = (type: GrenadeType): THREE.Group => {
      const gGroup = new THREE.Group();
      const bodyColor = type === 'he' ? 0x3f4d3b : type === 'smoke' ? 0x64748b : 0xd4d4d8;
      const bandColor = type === 'he' ? 0xef4444 : type === 'smoke' ? 0x38bdf8 : 0xfacc15;
      const body = new THREE.Mesh(
        grenadeCanisterGeo,
        new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.55, metalness: 0.35 }),
      );
      gGroup.add(body);
      const band = new THREE.Mesh(
        grenadeBandGeo,
        new THREE.MeshStandardMaterial({ color: bandColor, roughness: 0.4, metalness: 0.25 }),
      );
      band.position.y = 0.015;
      gGroup.add(band);
      const cap = new THREE.Mesh(
        grenadeCapGeo,
        new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.35, metalness: 0.8 }),
      );
      cap.position.y = 0.072;
      gGroup.add(cap);
      return gGroup;
    };

    const throwGrenade = (type: GrenadeType) => {
      if (hp <= 0 || roundBanner) return;
      if (type === 'he') {
        if (heCount <= 0) return;
        heCount -= 1;
      } else if (type === 'smoke') {
        if (smokeCount <= 0) return;
        smokeCount -= 1;
      } else {
        if (flashCount <= 0) return;
        flashCount -= 1;
      }

      if (currentSlot === 5) {
        grenadeThrowTimer = 0.42;
      }

      const mesh = createGrenadeMesh(type);
      camera.getWorldDirection(_rayDir);
      mesh.position.copy(camera.position).addScaledVector(_rayDir, 0.6);
      const vel = _rayDir.clone().multiplyScalar(17.5).add(new THREE.Vector3(0, 3.8, 0));
      scene.add(mesh);
      grenades.push({
        type,
        mesh,
        vel,
        fuse: type === 'flash' ? 1.1 : type === 'smoke' ? 1.35 : 1.55,
      });
      if (currentMode === 'match') {
        mpClient.sendGrenadeThrow(
          type,
          { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z },
          { x: vel.x, y: vel.y, z: vel.z },
        );
      }
      ensureValidActiveGrenade();
      syncSlotItemVisibility();
      soundFX.playMechanicalClick(620, 0.08);
      pushHud();
    };

    const applyBotDamage = (bot: TacticalBot, dmg: number, isHead: boolean, weaponLabel: string) => {
      if (!bot.alive) return;
      bot.hp -= dmg;
      damageDealt += dmg;
      bot.flashTimer = 0.12;
      bot.flinchAmount = isHead ? 1.35 : 0.85;
      bot.torsoMat.emissive.setHex(0xffffff);
      bot.headMat.emissive.setHex(0xffffff);
      recordBotNeuralDamage(bot, bot.hp <= 0, botDifficultyRef.current);

      if (bot.hp <= 0) {
        bot.alive = false;
        bot.dying = true;
        bot.deathTimer = 0;
        kills += 1;
        if (isHead) headshots += 1;
        money = Math.min(16000, money + 300);
        callbacksRef.current.onKill({
          id: killIdSeq++,
          weapon: weaponLabel,
          zone: bot.spawn.zoneName,
          headshot: isHead,
        });

        const aliveLeft = bots.filter((b) => b.alive).length;
        if (aliveLeft === 0 && bombState !== 'exploded') {
          finishRound('T', 'Усіх противників ліквідовано');
        }
      }
      pushHud();
    };

    const detonateBarrel = (barrelId: string, dealDamage: boolean) => {
      const barrel = tacticalMap.barrels.find((b) => b.id === barrelId);
      if (!barrel || barrel.exploded) return;
      barrel.exploded = true;
      barrel.group.visible = false;
      barrel.group.traverse((c) => {
        c.visible = false;
      });
      barrel.collider.minY = -999;
      barrel.collider.maxY = -998;

      spawnExplosion(barrel.position, 1.35);

      if (!dealDamage) return;

      if (currentMode === 'match') {
        mpClient.sendBarrelExplode(barrel.id);
      }

      const blastRadius = 7.6;
      if (currentMode === 'training') {
        bots.forEach((b) => {
          if (!b.alive) return;
          const dist = b.group.position.distanceTo(barrel.position);
          if (dist < blastRadius) {
            const dmg = Math.round(145 * (1 - dist / blastRadius));
            if (dmg > 6) {
              soundFX.playHit(false);
              callbacksRef.current.onHitMarker(false);
              applyBotDamage(b, dmg, false, 'Вибух бочки');
            }
          }
        });
      } else {
        for (const rp of remotePlayers.values()) {
          if (!rp.alive || rp.team === localTeam) continue;
          const dist = rp.group.position.distanceTo(barrel.position);
          if (dist < blastRadius) {
            const dmg = Math.round(145 * (1 - dist / blastRadius));
            if (dmg > 6) {
              soundFX.playHit(false);
              callbacksRef.current.onHitMarker(false);
              const z = tacticalMap.zoneResolver(rp.group.position.x, rp.group.position.z);
              mpClient.sendHit(rp.id, dmg, false, 'Вибух бочки', z, 0.76);
            }
          }
        }
      }

      const selfDist = playerPos.distanceTo(barrel.position);
      if (selfDist < 4.8 && hp > 0 && !roundBanner && !(godModeUnlockedRef.current && godModeActive)) {
        const rawSelf = Math.round(46 * (1 - selfDist / 4.8));
        if (rawSelf > 4) {
          if (currentMode === 'training') {
            const absorbed = armor > 0 ? Math.round(rawSelf * 0.45) : 0;
            armor = Math.max(0, armor - absorbed);
            hp = Math.max(0, hp - (rawSelf - absorbed));
            soundFX.playPlayerHurt();
            callbacksRef.current.onPlayerHurt();
            if (hp <= 0) {
              finishRound('CT', 'Ви підірвалися на бочці');
            } else {
              pushHud();
            }
          } else {
            soundFX.playPlayerHurt();
            callbacksRef.current.onPlayerHurt();
          }
        }
      }

      const mapSnap = tacticalMap;
      tacticalMap.barrels.forEach((other) => {
        if (!other.exploded && other.position.distanceTo(barrel.position) < 6.4) {
          const tid = window.setTimeout(() => {
            if (!disposed && tacticalMap === mapSnap && !other.exploded) {
              detonateBarrel(other.id, true);
            }
          }, 115);
          barrelTimers.push(tid);
        }
      });
    };

    const pickPrioritizedHit = (
      hits: THREE.Intersection[],
      idKey: 'botId' | 'playerId',
    ): THREE.Intersection | null => {
      if (hits.length === 0) return null;
      const first = hits[0];
      const entityId = first.object.userData[idKey];
      const headGraze = hits.find(
        (h) =>
          h.object.userData[idKey] === entityId &&
          Boolean(h.object.userData.isHead) &&
          h.distance - first.distance <= 0.14,
      );
      return headGraze ?? first;
    };

    const fireWeapon = (isHeavyKnife = false) => {
      if (fireCooldown > 0 || isReloading || hp <= 0 || roundBanner) return;
      if (currentSlot === 4) {
        return;
      }
      if (currentSlot === 5) {
        if (getOwnedGrenadeCount() > 0) {
          ensureValidActiveGrenade();
          throwGrenade(activeGrenade);
          fireCooldown = WEAPON_CONFIGS[5].cooldown;
        } else {
          soundFX.playEmptyClick();
          fireCooldown = 0.25;
        }
        return;
      }
      const cfg = WEAPON_CONFIGS[currentSlot];
      const variant = getWeaponVariant(currentSlot, activePrimary, activeSecondary);
      const weaponDamage = variant ? variant.damage : cfg.damage;
      const weaponHeadMult = variant ? variant.headMultiplier : cfg.headMultiplier;
      const weaponArmorPen = variant ? variant.armorPen : cfg.armorPen;
      const weaponRange = variant ? variant.range : cfg.range;
      const weaponLabel = variant ? variant.shortLabel : cfg.shortLabel;
      const weaponCooldown = variant ? variant.cooldown : cfg.cooldown;
      const pellets = variant ? variant.pellets : 1;

      // Ensure camera matrix matches latest mouse yaw/pitch before raycasting
      _euler.set(pitch + recoilPitch, yaw + recoilYaw, cameraRoll, 'YXZ');
      camera.quaternion.setFromEuler(_euler);
      camera.updateMatrixWorld(true);

      if (currentSlot === 1 || currentSlot === 2) {
        const st = ammoState[currentSlot];
        if (st.mag <= 0) {
          soundFX.playEmptyClick();
          startReload();
          return;
        }
        st.mag -= 1;
        fireCooldown = weaponCooldown;
        flashTimer = 0.05;
        hideAllVariantFlashes();
        if (!isScoped) {
          if (currentSlot === 1) {
            viewmodels.variantFlashes.primary[activePrimary].visible = true;
          } else {
            viewmodels.variantFlashes.secondary[activeSecondary].visible = true;
          }
        }

        if (variant) {
          recoilPitch = variant.recoilPitch;
          recoilYaw = (Math.random() - 0.5) * variant.recoilYaw;
          recoilZ = variant.recoilZ;
          recoilRotX = variant.recoilRotX;
          playVariantSound(variant.sound);

          if (currentSlot === 1) {
            if (activePrimary === 'aw9') {
              boltCycleTimer = 0.92;
              shellEjectedForShot = false;
              if (isScoped) {
                setScoped(false);
              }
            } else {
              ejectBrassShell();
            }
          } else {
            slideBlowback = 1.0;
            ejectBrassShell();
          }
        }
        pushHud();
      } else {
        knifeHeavyMode = isHeavyKnife;
        knifeAnimDuration = isHeavyKnife ? 0.52 : 0.34;
        knifeAnimTimer = knifeAnimDuration;
        fireCooldown = isHeavyKnife ? 0.65 : cfg.cooldown;
      }

      const baseDir = new THREE.Vector3();
      _rayOrigin.copy(camera.position);
      camera.getWorldDirection(baseDir);

      // Accumulate pellet hits so shotguns play one crisp hitmarker/sound and apply combined damage
      const botDmgMap = new Map<number, { dmg: number; head: boolean }>();
      const rpDmgMap = new Map<string, { dmg: number; head: boolean; zone: string }>();
      let didHitTarget = false;
      let anyHeadshot = false;
      let firstHitPoint: THREE.Vector3 | null = null;

      // Pre-collect alive hit meshes once per trigger pull
      const aliveBotMeshes: THREE.Mesh[] = [];
      const enemyPlayerMeshes: THREE.Mesh[] = [];
      if (currentMode === 'training') {
        bots.forEach((b) => {
          if (b.alive) {
            b.group.updateMatrixWorld(true);
            aliveBotMeshes.push(...b.hitMeshes);
          }
        });
      } else {
        for (const rp of remotePlayers.values()) {
          if (rp.alive && rp.team !== localTeam) {
            rp.group.updateMatrixWorld(true);
            enemyPlayerMeshes.push(...rp.hitMeshes);
          }
        }
      }

      const moveSpeed = Math.hypot(playerVel.x, playerVel.z);
      let baseSpread = variant ? (isScoped && variant.canScope ? 0.0002 : variant.baseSpread) : 0;
      if (currentSlot !== 3) {
        if (!grounded) baseSpread += 0.052;
        else if (moveSpeed > 2.4) baseSpread += moveSpeed * 0.0038;
        if (isCrouching) baseSpread *= 0.45;
      }

      const tracerColor = variant ? variant.tracerColor : 0xffd166;
      const tracerLife = variant ? variant.tracerLife : 0.08;
      const tracerStartBase = camera.position.clone().add(new THREE.Vector3(0, -0.08, 0));

      for (let p = 0; p < pellets; p++) {
        _rayDir.copy(baseDir);
        if (currentSlot !== 3) {
          _rayDir.x += (Math.random() - 0.5) * baseSpread;
          _rayDir.y += (Math.random() - 0.5) * baseSpread;
          _rayDir.z += (Math.random() - 0.5) * baseSpread;
          _rayDir.normalize();
        }

        raycaster.set(_rayOrigin, _rayDir);
        raycaster.near = 0.05;
        raycaster.far = weaponRange;

        const worldHits = raycaster.intersectObjects(tacticalMap.shootableWorldMeshes, false);
        const activeWorldHit = worldHits.find((h) => {
          const bid = h.object.userData?.barrelId as string | undefined;
          if (!bid) return true;
          const barrel = tacticalMap.barrels.find((b) => b.id === bid);
          return Boolean(barrel && !barrel.exploded);
        });
        const worldDist = activeWorldHit ? activeWorldHit.distance : weaponRange;

        let hitPoint = _rayOrigin.clone().addScaledVector(_rayDir, worldDist);
        let hitEnemyOrBarrel = false;

        if (currentMode === 'training') {
          const botHits = raycaster.intersectObjects(aliveBotMeshes, false);
          const bestBotHit = pickPrioritizedHit(botHits, 'botId');

          if (bestBotHit && bestBotHit.distance <= worldDist) {
            hitPoint = bestBotHit.point.clone();
            const botId = bestBotHit.object.userData.botId as number;
            const isHead = Boolean(bestBotHit.object.userData.isHead);
            const bot = bots[botId];
            if (bot && bot.alive) {
              didHitTarget = true;
              hitEnemyOrBarrel = true;
              if (isHead) anyHeadshot = true;
              const baseDmg = currentSlot === 3 && isHeavyKnife ? 105 : weaponDamage;
              const finalDmg = Math.round(isHead ? baseDmg * weaponHeadMult : baseDmg);
              const prev = botDmgMap.get(botId);
              if (prev) {
                prev.dmg += finalDmg;
                prev.head = prev.head || isHead;
              } else {
                botDmgMap.set(botId, { dmg: finalDmg, head: isHead });
              }
              spawnImpactSparks(hitPoint, _rayDir.clone().negate(), true);
            }
          } else if (currentSlot === 3 && p === 0) {
            let closestBot: TacticalBot | null = null;
            let closestBotDist = weaponRange;
            for (const b of bots) {
              if (!b.alive) continue;
              const bCenter = new THREE.Vector3(b.group.position.x, b.group.position.y + 1.15, b.group.position.z);
              const toBot = bCenter.sub(_rayOrigin);
              const dist = toBot.length();
              if (dist <= closestBotDist && dist > 0.1) {
                toBot.divideScalar(dist);
                if (toBot.dot(_rayDir) > 0.84 && dist <= worldDist + 0.35) {
                  closestBot = b;
                  closestBotDist = dist;
                }
              }
            }
            if (closestBot) {
              didHitTarget = true;
              hitEnemyOrBarrel = true;
              const baseDmg = isHeavyKnife ? 105 : weaponDamage;
              botDmgMap.set(closestBot.id, { dmg: baseDmg, head: false });
            }
          }
        } else {
          const playerHits = raycaster.intersectObjects(enemyPlayerMeshes, false);
          const bestPlayerHit = pickPrioritizedHit(playerHits, 'playerId');

          if (bestPlayerHit && bestPlayerHit.distance <= worldDist) {
            hitPoint = bestPlayerHit.point.clone();
            const targetId = bestPlayerHit.object.userData.playerId as string;
            const isHead = Boolean(bestPlayerHit.object.userData.isHead);
            const rp = remotePlayers.get(targetId);
            if (rp && rp.alive) {
              didHitTarget = true;
              hitEnemyOrBarrel = true;
              if (isHead) anyHeadshot = true;
              const baseDmg = currentSlot === 3 && isHeavyKnife ? 105 : weaponDamage;
              const finalDmg = Math.round(isHead ? baseDmg * weaponHeadMult : baseDmg);
              const targetZone = tacticalMap.zoneResolver(rp.group.position.x, rp.group.position.z);
              const prev = rpDmgMap.get(targetId);
              if (prev) {
                prev.dmg += finalDmg;
                prev.head = prev.head || isHead;
              } else {
                rpDmgMap.set(targetId, { dmg: finalDmg, head: isHead, zone: targetZone });
              }
              spawnImpactSparks(hitPoint, _rayDir.clone().negate(), true);
            }
          } else if (currentSlot === 3 && p === 0) {
            let closestRp: RemotePlayerEntity | null = null;
            let closestDist = weaponRange;
            for (const rp of remotePlayers.values()) {
              if (!rp.alive || rp.team === localTeam) continue;
              const pCenter = new THREE.Vector3(rp.group.position.x, rp.group.position.y + 1.1, rp.group.position.z);
              const toP = pCenter.sub(_rayOrigin);
              const dist = toP.length();
              if (dist <= closestDist && dist > 0.1) {
                toP.divideScalar(dist);
                if (toP.dot(_rayDir) > 0.84 && dist <= worldDist + 0.35) {
                  closestRp = rp;
                  closestDist = dist;
                }
              }
            }
            if (closestRp) {
              didHitTarget = true;
              hitEnemyOrBarrel = true;
              const baseDmg = isHeavyKnife ? 105 : weaponDamage;
              const targetZone = tacticalMap.zoneResolver(closestRp.group.position.x, closestRp.group.position.z);
              rpDmgMap.set(closestRp.id, { dmg: baseDmg, head: false, zone: targetZone });
            }
          }
        }

        // Check barrel hit (gunshot or knife direct hit or close knife slash sweep)
        if (!hitEnemyOrBarrel) {
          const hitBarrelId = activeWorldHit?.object.userData?.barrelId as string | undefined;
          if (hitBarrelId) {
            didHitTarget = true;
            hitEnemyOrBarrel = true;
            detonateBarrel(hitBarrelId, true);
          } else if (currentSlot === 3 && p === 0) {
            for (const b of tacticalMap.barrels) {
              if (b.exploded) continue;
              const toBarrel = b.position.clone().sub(_rayOrigin);
              const dist = toBarrel.length();
              if (dist <= 3.1 && dist > 0.1) {
                toBarrel.divideScalar(dist);
                if (toBarrel.dot(_rayDir) > 0.78) {
                  didHitTarget = true;
                  hitEnemyOrBarrel = true;
                  detonateBarrel(b.id, true);
                  break;
                }
              }
            }
          }
        }

        if (!hitEnemyOrBarrel && activeWorldHit && currentSlot !== 3) {
          const normal = activeWorldHit.face ? activeWorldHit.face.normal.clone() : new THREE.Vector3(0, 1, 0);
          spawnImpactSparks(activeWorldHit.point, normal, false);
        }

        if (!firstHitPoint) {
          firstHitPoint = hitPoint.clone();
        }

        if (currentSlot !== 3 && !isScoped) {
          const tracerStart = tracerStartBase.clone().addScaledVector(_rayDir, 0.5);
          spawnTracer(tracerStart, hitPoint, tracerColor, tracerLife);
        }
      }

      // Apply accumulated damage & play single hitmarker/audio feedback per shot
      if (currentMode === 'training') {
        botDmgMap.forEach(({ dmg, head }, botId) => {
          const bot = bots[botId];
          if (bot && bot.alive) {
            applyBotDamage(bot, dmg, head, weaponLabel);
          }
        });
      } else {
        rpDmgMap.forEach(({ dmg, head, zone }, targetId) => {
          mpClient.sendHit(targetId, dmg, head, weaponLabel, zone, weaponArmorPen);
        });
      }

      if (didHitTarget && currentSlot !== 3) {
        soundFX.playHit(anyHeadshot);
        callbacksRef.current.onHitMarker(anyHeadshot);
      } else if (didHitTarget && currentSlot === 3) {
        if (botDmgMap.size > 0 || rpDmgMap.size > 0) {
          soundFX.playHit(anyHeadshot);
        }
        callbacksRef.current.onHitMarker(anyHeadshot);
      }

      const shootOrigin = tracerStartBase.clone().addScaledVector(baseDir, 0.5);
      const shootTarget = firstHitPoint ?? _rayOrigin.clone().addScaledVector(baseDir, weaponRange);

      if (currentMode === 'match') {
        mpClient.sendShoot(
          currentSlot,
          { x: shootOrigin.x, y: shootOrigin.y, z: shootOrigin.z },
          { x: shootTarget.x, y: shootTarget.y, z: shootTarget.z },
          isScoped,
        );
      }

      if (currentSlot === 3) {
        soundFX.playKnifeSlash(didHitTarget);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        callbacksRef.current.onToggleScoreboard(true);
        return;
      }
      if (modalOpenRef.current) return;
      if ((e.code === 'NumLock' || e.key === 'NumLock') && flyUnlockedRef.current) {
        e.preventDefault();
        if (!e.repeat) {
          flyActive = !flyActive;
          playerVel.y = 0;
          if (flyActive) {
            grounded = false;
          }
          pushHud();
        }
        return;
      }
      if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Enter') && godModeUnlockedRef.current) {
        e.preventDefault();
        if (!e.repeat) {
          godModeActive = !godModeActive;
          if (godModeActive && hp > 0) {
            hp = 100;
          }
          pushHud();
        }
        return;
      }
      keys[e.code] = true;
      if (e.code === 'Digit1') switchSlot(1);
      else if (e.code === 'Digit2') switchSlot(2);
      else if (e.code === 'Digit3') switchSlot(3);
      else if (e.code === 'Digit4') switchSlot(4);
      else if (e.code === 'Digit5') switchSlot(5);
      else if (e.code === 'KeyR') startReload();
      else if (e.code === 'KeyG') throwGrenade('he');
      else if (e.code === 'KeyQ') throwGrenade('smoke');
      else if (e.code === 'KeyF') throwGrenade('flash');
      else if (e.code === 'KeyB') {
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        callbacksRef.current.onOpenBuyMenu();
      } else if (
        e.code === 'Space' &&
        !(flyUnlockedRef.current && flyActive) &&
        grounded &&
        document.pointerLockElement === canvas &&
        hp > 0
      ) {
        playerVel.y = JUMP_VEL;
        grounded = false;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        callbacksRef.current.onToggleScoreboard(false);
        return;
      }
      keys[e.code] = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      if (pointerLockGraceFrames > 0) {
        pointerLockGraceFrames -= 1;
        return;
      }
      if (performance.now() - pointerLockTimestamp < 55) return;
      const rawDx = e.movementX;
      const rawDy = e.movementY;
      if (!Number.isFinite(rawDx) || !Number.isFinite(rawDy)) return;
      if (Math.abs(rawDx) > 260 || Math.abs(rawDy) > 260) return;

      const dx = THREE.MathUtils.clamp(rawDx, -95, 95);
      const dy = THREE.MathUtils.clamp(rawDy, -95, 95);
      const sensitivity = isScoped ? 0.00085 : 0.0020;
      yaw -= dx * sensitivity;
      pitch -= dy * sensitivity;
      pitch = THREE.MathUtils.clamp(pitch, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);

      swayTargetX = THREE.MathUtils.clamp(swayTargetX - dx * 0.00045, -0.032, 0.032);
      swayTargetY = THREE.MathUtils.clamp(swayTargetY + dy * 0.00045, -0.028, 0.028);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (modalOpenRef.current) return;
      if (document.pointerLockElement !== canvas) {
        canvas.requestPointerLock();
        return;
      }
      if (e.button === 0) {
        mousePrimaryHeld = true;
        fireWeapon(false);
      } else if (e.button === 2) {
        if (currentSlot === 1 && PRIMARY_WEAPONS[activePrimary].canScope) setScoped(!isScoped);
        else if (currentSlot === 3) fireWeapon(true);
        else if (currentSlot === 5) cycleActiveGrenade();
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        mousePrimaryHeld = false;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (document.pointerLockElement !== canvas || modalOpenRef.current) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      const next = (((currentSlot - 1 + dir + 5) % 5) + 1) as WeaponSlot;
      switchSlot(next);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onPointerLockChangeEvt = () => {
      const locked = document.pointerLockElement === canvas;
      if (locked) {
        pointerLockGraceFrames = 3;
        pointerLockTimestamp = performance.now();
      } else {
        mousePrimaryHeld = false;
        Object.keys(keys).forEach((k) => {
          keys[k] = false;
        });
      }
      callbacksRef.current.onPointerLockChange(locked);
    };

    canvasLockFnRef.current = () => {
      if (document.pointerLockElement !== canvas) {
        canvas.requestPointerLock();
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChangeEvt);
    window.addEventListener('resize', onResize);

    const getSupportHeight = (x: number, z: number, currentY: number): number => {
      let highest = 0;
      for (const r of tacticalMap.ramps as RampCollider[]) {
        if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
          const t = THREE.MathUtils.clamp((x - r.startX) / (r.endX - r.startX), 0, 1);
          const rampY = THREE.MathUtils.lerp(r.startY, r.endY, t);
          if (rampY <= currentY + 0.55 && rampY > highest) highest = rampY;
        }
      }
      for (const b of tacticalMap.colliders as BoxCollider[]) {
        if (
          x + PLAYER_RADIUS * 0.35 > b.minX &&
          x - PLAYER_RADIUS * 0.35 < b.maxX &&
          z + PLAYER_RADIUS * 0.35 > b.minZ &&
          z - PLAYER_RADIUS * 0.35 < b.maxZ
        ) {
          if (b.maxY <= currentY + 0.5 && b.maxY > highest) highest = b.maxY;
        }
      }
      return highest;
    };

    const resolveHorizontal = (pos: THREE.Vector3) => {
      const footY = pos.y + 0.45;
      const headY = pos.y + currentEyeHeight;
      for (const b of tacticalMap.colliders as BoxCollider[]) {
        if (headY <= b.minY || footY >= b.maxY) continue;
        const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
        const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = PLAYER_RADIUS - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            const penLeft = Math.abs(pos.x - b.minX);
            const penRight = Math.abs(b.maxX - pos.x);
            const penFront = Math.abs(pos.z - b.minZ);
            const penBack = Math.abs(b.maxZ - pos.z);
            const minPen = Math.min(penLeft, penRight, penFront, penBack);
            if (minPen === penLeft) pos.x = b.minX - PLAYER_RADIUS;
            else if (minPen === penRight) pos.x = b.maxX + PLAYER_RADIUS;
            else if (minPen === penFront) pos.z = b.minZ - PLAYER_RADIUS;
            else pos.z = b.maxZ + PLAYER_RADIUS;
          }
        }
      }
    };

    const bounceGrenadeWalls = (g: GrenadeProjectile) => {
      const radius = 0.12;
      const p = g.mesh.position;
      for (const b of tacticalMap.colliders as BoxCollider[]) {
        if (p.y + radius <= b.minY || p.y - radius >= b.maxY) continue;
        const cx = THREE.MathUtils.clamp(p.x, b.minX, b.maxX);
        const cz = THREE.MathUtils.clamp(p.z, b.minZ, b.maxZ);
        const dx = p.x - cx;
        const dz = p.z - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const push = radius - dist;
          p.x += nx * push;
          p.z += nz * push;
          const vn = g.vel.x * nx + g.vel.z * nz;
          if (vn < 0) {
            g.vel.x -= 1.55 * vn * nx;
            g.vel.z -= 1.55 * vn * nz;
            g.vel.multiplyScalar(0.75);
            if (Math.abs(vn) > 2.2) {
              soundFX.playMechanicalClick(840, 0.045);
            }
          }
        }
      }
    };

    const spawnExplosion = (pos: THREE.Vector3, scale = 1.0) => {
      const camDist = camera.position.distanceTo(pos);
      soundFX.playExplosion(camDist);
      if (camDist < 24 * scale) {
        explosionShake = Math.max(explosionShake, (1 - camDist / (24 * scale)) * 1.15 * scale);
      }

      const groundY = getSupportHeight(pos.x, pos.z, pos.y + 0.6);
      const center = pos.clone();
      if (center.y < groundY + 0.18) center.y = groundY + 0.18;

      const fireCoreMat = new THREE.MeshBasicMaterial({
        color: 0xfff5c0,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const fireCore = new THREE.Mesh(explosionCoreGeo, fireCoreMat);
      fireCore.position.copy(center);
      fireCore.scale.setScalar(0.3 * scale);
      scene.add(fireCore);

      const fireOuterMat = new THREE.MeshBasicMaterial({
        color: 0xff6a1a,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const fireOuter = new THREE.Mesh(explosionCoreGeo, fireOuterMat);
      fireOuter.position.copy(center);
      fireOuter.scale.setScalar(0.45 * scale);
      scene.add(fireOuter);

      const shockRingMat = new THREE.MeshBasicMaterial({
        color: 0xffb347,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const shockRing = new THREE.Mesh(shockRingGeo, shockRingMat);
      shockRing.rotation.x = -Math.PI / 2;
      shockRing.position.set(pos.x, groundY + 0.08, pos.z);
      shockRing.scale.setScalar(0.4 * scale);
      scene.add(shockRing);

      const light = new THREE.PointLight(0xff7722, 22 * scale, 22 * scale, 1.5);
      light.position.set(pos.x, center.y + 0.6, pos.z);
      scene.add(light);

      explosions.push({
        fireCore,
        fireCoreMat,
        fireOuter,
        fireOuterMat,
        shockRing,
        shockRingMat,
        light,
        age: 0,
        duration: 0.45,
        scale,
      });

      // Ground charred scorch mark
      const scorchMat = new THREE.MeshBasicMaterial({
        map: scorchTex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      });
      const scorch = new THREE.Mesh(scorchGeo, scorchMat);
      scorch.rotation.x = -Math.PI / 2;
      scorch.position.set(pos.x, groundY + 0.025, pos.z);
      scorch.scale.setScalar(1.95 * scale);
      scene.add(scorch);
      scorchMarks.push(scorch);
      if (scorchMarks.length > 24) {
        const oldest = scorchMarks.shift()!;
        scene.remove(oldest);
        (oldest.material as THREE.Material).dispose();
      }

      // Billowing fire & thick dark explosion smoke plume
      for (let i = 0; i < 16; i++) {
        const isHot = i < 6;
        const mat = new THREE.MeshStandardMaterial({
          color: isHot ? 0xff7b29 : i % 2 === 0 ? 0x262423 : 0x3b3633,
          emissive: isHot ? new THREE.Color(0xff5500) : new THREE.Color(0x000000),
          emissiveIntensity: isHot ? 1.4 : 0,
          roughness: 0.95,
          metalness: 0.02,
          transparent: true,
          opacity: isHot ? 0.9 : 0.78,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(blastSmokeGeo, mat);
        const angle = Math.random() * Math.PI * 2;
        const rad = (0.2 + Math.random() * 0.9) * scale;
        mesh.position.set(
          pos.x + Math.cos(angle) * rad * 0.4,
          center.y + Math.random() * 0.4,
          pos.z + Math.sin(angle) * rad * 0.4,
        );
        mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        scene.add(mesh);
        const maxLife = isHot ? 0.48 + Math.random() * 0.28 : 1.4 + Math.random() * 0.9;
        blastParticles.push({
          mesh,
          mat,
          vel: new THREE.Vector3(
            Math.cos(angle) * (isHot ? 3.5 : 2.2) * scale,
            (isHot ? 3.8 + Math.random() * 3.5 : 2.4 + Math.random() * 3.6) * scale,
            Math.sin(angle) * (isHot ? 3.5 : 2.2) * scale,
          ),
          rotVel: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2.4),
          life: maxLife,
          maxLife,
          gravity: isHot ? -1.5 : -0.8,
          startScale: (isHot ? 0.65 : 0.55) * scale,
          endScale: (isHot ? 2.1 : 3.1) * scale,
          startOpacity: isHot ? 0.9 : 0.78,
          bounce: false,
        });
      }

      // Bright embers & hot sparks
      for (let i = 0; i < 16; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xffbe0b : 0xff5400,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(emberGeo, mat);
        mesh.position.copy(center);
        scene.add(mesh);
        const theta = Math.random() * Math.PI * 2;
        const speed = (6 + Math.random() * 10) * scale;
        const maxLife = 0.5 + Math.random() * 0.45;
        blastParticles.push({
          mesh,
          mat,
          vel: new THREE.Vector3(
            Math.cos(theta) * speed,
            (3.5 + Math.random() * 7.5) * scale,
            Math.sin(theta) * speed,
          ),
          rotVel: new THREE.Vector3(0, 0, 0),
          life: maxLife,
          maxLife,
          gravity: 13.5,
          startScale: 1.2 * scale,
          endScale: 0.15,
          startOpacity: 1,
          bounce: true,
        });
      }

      // Heavy shrapnel & concrete chunks
      for (let i = 0; i < 14; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: i % 3 === 0 ? 0x1e2024 : 0x574c3d,
          roughness: 0.85,
          metalness: i % 3 === 0 ? 0.7 : 0.08,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(debrisGeo, mat);
        mesh.position.copy(center);
        scene.add(mesh);
        const theta = Math.random() * Math.PI * 2;
        const speed = (4.5 + Math.random() * 8.5) * scale;
        const maxLife = 1.1 + Math.random() * 0.7;
        blastParticles.push({
          mesh,
          mat,
          vel: new THREE.Vector3(
            Math.cos(theta) * speed,
            (4.0 + Math.random() * 6.5) * scale,
            Math.sin(theta) * speed,
          ),
          rotVel: new THREE.Vector3(10 + Math.random() * 12, 10 + Math.random() * 12, 10 + Math.random() * 12),
          life: maxLife,
          maxLife,
          gravity: 20,
          startScale: 0.9 * scale,
          endScale: 0.65 * scale,
          startOpacity: 1,
          bounce: true,
        });
      }
    };

    const spawnFlashPop = (pos: THREE.Vector3) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(explosionCoreGeo, mat);
      mesh.position.copy(pos);
      scene.add(mesh);
      blastParticles.push({
        mesh,
        mat,
        vel: new THREE.Vector3(0, 0, 0),
        rotVel: new THREE.Vector3(0, 0, 0),
        life: 0.16,
        maxLife: 0.16,
        gravity: 0,
        startScale: 0.3,
        endScale: 1.7,
        startOpacity: 0.95,
        bounce: false,
      });
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    pushHud();

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      idleTime += dt;

      if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) {
          hideAllVariantFlashes();
        }
      }

      // Round end transition & timers
      if (currentMode === 'training') {
        if (roundBanner) {
          roundEndCooldown -= dt;
          if (roundEndCooldown <= 0) {
            const matchFinished = tScore >= 5 || ctScore >= 5;
            round = matchFinished ? 1 : round + 1;
            resetRound(matchFinished);
            pushHud();
          }
        } else {
          if (bombState === 'planted') {
            bombTimer -= dt;
            bombBeepAccum += dt;
            const beepInterval = bombTimer < 10 ? 0.28 : bombTimer < 20 ? 0.55 : 0.95;
            c4LedMat.color.setHex(bombBeepAccum < 0.12 ? 0xff4444 : 0x550000);
            if (bombBeepAccum >= beepInterval) {
              bombBeepAccum = 0;
              soundFX.playBombBeep(bombTimer < 10);
            }
            if (bombTimer <= 0) {
              bombState = 'exploded';
              if (plantedWorldPos) {
                spawnExplosion(plantedWorldPos, 1.85);
              } else {
                soundFX.playExplosion(0);
              }
              finishRound('T', 'Бомба C4 вибухнула');
            }
          } else {
            roundTime -= dt;
            if (roundTime <= 0) {
              roundTime = 0;
              finishRound('CT', 'Час раунду вичерпано');
            }
          }
        }
      } else {
        // Server-synced countdown visual & audio beep in multiplayer match
        if (bombState === 'planted' && !roundBanner) {
          bombTimer = Math.max(0, bombTimer - dt);
          bombBeepAccum += dt;
          const beepInterval = bombTimer < 10 ? 0.28 : bombTimer < 20 ? 0.55 : 0.95;
          c4LedMat.color.setHex(bombBeepAccum < 0.12 ? 0xff4444 : 0x550000);
          if (bombBeepAccum >= beepInterval) {
            bombBeepAccum = 0;
            soundFX.playBombBeep(bombTimer < 10);
          }
        } else if (bombState === 'idle' && !roundBanner) {
          roundTime = Math.max(0, roundTime - dt);
        }
      }

      // C4 Planting (T) & Defusing (CT)
      const locked = document.pointerLockElement === canvas && !modalOpenRef.current;

      // Full-auto firing for rifles, SMG, and LMG while holding LMB
      if (
        locked &&
        mousePrimaryHeld &&
        !isReloading &&
        fireCooldown <= 0 &&
        (currentSlot === 1 || currentSlot === 2)
      ) {
        const heldVariant = getWeaponVariant(currentSlot, activePrimary, activeSecondary);
        if (heldVariant?.autoFire) {
          fireWeapon(false);
        }
      }

      const nearSite = getNearbySite();
      const nearBomb = isNearPlantedBomb();

      const plantHeld = Boolean(keys['KeyE'] || (currentSlot === 4 && mousePrimaryHeld));

      if (
        locked &&
        hp > 0 &&
        !roundBanner &&
        localTeam === 'T' &&
        (bombState === 'idle' || bombState === 'planting') &&
        nearSite &&
        plantHeld
      ) {
        if (bombState === 'idle') {
          if (currentSlot !== 4) {
            prePlantSlot = currentSlot;
            currentSlot = 4;
            equipAnim = 0.65;
            setScoped(false);
            syncSlotItemVisibility();
          }
          lastPlantDigitCount = 0;
        }
        bombState = 'planting';
        plantProgress = Math.min(1, plantProgress + dt / 2.8);
        const digitCount = Math.min(7, Math.floor(plantProgress * 7) + 1);
        if (digitCount > lastPlantDigitCount) {
          for (let d = lastPlantDigitCount; d < digitCount; d++) {
            soundFX.playC4KeypadBeep(d);
          }
          lastPlantDigitCount = digitCount;
          plantCode = C4_CODE.slice(0, digitCount);
          viewmodels.parts.updateC4Display(plantCode, false);
          pushHud();
        }
        if (plantProgress >= 1) {
          bombState = 'planted';
          plantCode = C4_CODE;
          viewmodels.parts.updateC4Display(C4_CODE, true);
          bombTimer = 40;
          plantedSite = nearSite;
          plantedWorldPos = playerPos.clone();
          c4Group.position.set(playerPos.x, playerPos.y, playerPos.z);
          c4Group.visible = true;
          money = Math.min(16000, money + 300);
          prePlantSlot = null;
          soundFX.playC4Armed();
          if (currentMode === 'match') {
            mpClient.sendBombPlant(nearSite, playerPos.x, playerPos.y, playerPos.z);
          }
          syncSlotItemVisibility();
          pushHud();
        }
      } else if (bombState === 'planting') {
        bombState = 'idle';
        plantProgress = 0;
        plantCode = '';
        lastPlantDigitCount = 0;
        viewmodels.parts.updateC4Display('', false);
        if (prePlantSlot !== null && prePlantSlot !== currentSlot) {
          currentSlot = prePlantSlot;
          equipAnim = 0.55;
          syncSlotItemVisibility();
        }
        prePlantSlot = null;
        pushHud();
      }

      if (
        currentMode === 'match' &&
        locked &&
        hp > 0 &&
        !roundBanner &&
        localTeam === 'CT' &&
        bombState === 'planted' &&
        nearBomb &&
        plantHeld
      ) {
        defuseProgress = Math.min(1, defuseProgress + dt / 3.0);
        if (defuseProgress >= 1) {
          defuseProgress = 0;
          mpClient.sendBombDefuse();
        }
      } else {
        defuseProgress = 0;
      }

      syncSlotItemVisibility();

      // Reload progress
      if (isReloading) {
        reloadElapsed += dt;
        if (reloadElapsed >= reloadDuration && (currentSlot === 1 || currentSlot === 2)) {
          const variant = getWeaponVariant(currentSlot, activePrimary, activeSecondary);
          const magSize = variant ? variant.magSize : WEAPON_CONFIGS[currentSlot].magSize;
          const st = ammoState[currentSlot];
          const need = magSize - st.mag;
          const take = Math.min(need, st.reserve);
          st.mag += take;
          st.reserve -= take;
          isReloading = false;
          reloadElapsed = 0;
          pushHud();
        }
      }

      // Movement, Crouch, Fly & Strafe Tilt
      const isFlyMode = Boolean(flyUnlockedRef.current && flyActive && hp > 0);
      isCrouching = isFlyMode ? false : Boolean(locked && (keys['KeyC'] || keys['ControlLeft']));
      currentEyeHeight = THREE.MathUtils.damp(currentEyeHeight, isCrouching ? CROUCH_EYE : STAND_EYE, 14, dt);

      let moveLen = 0;
      let strafeInput = 0;
      if (locked && hp > 0 && bombState !== 'planting' && defuseProgress === 0) {
        const cfg = WEAPON_CONFIGS[currentSlot];
        const moveVariant = getWeaponVariant(currentSlot, activePrimary, activeSecondary);
        const baseMoveSpeed = moveVariant ? moveVariant.moveSpeed : cfg.moveSpeed;
        const isBoostOrWalk = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
        const speed = isFlyMode
          ? isScoped
            ? 7.5
            : isBoostOrWalk
              ? 24.0
              : 15.0
          : baseMoveSpeed * (isScoped ? 0.52 : isCrouching ? 0.54 : isBoostOrWalk ? 0.58 : 1.0);

        _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
        _moveDir.set(0, 0, 0);

        if (keys['KeyW']) _moveDir.add(_forward);
        if (keys['KeyS']) _moveDir.sub(_forward);
        if (keys['KeyD']) {
          _moveDir.add(_right);
          strafeInput += 1;
        }
        if (keys['KeyA']) {
          _moveDir.sub(_right);
          strafeInput -= 1;
        }

        if (_moveDir.lengthSq() > 0) {
          _moveDir.normalize();
          playerVel.x = THREE.MathUtils.damp(playerVel.x, _moveDir.x * speed, 14, dt);
          playerVel.z = THREE.MathUtils.damp(playerVel.z, _moveDir.z * speed, 14, dt);
          moveLen = Math.hypot(playerVel.x, playerVel.z);
        } else {
          playerVel.x = THREE.MathUtils.damp(playerVel.x, 0, 14, dt);
          playerVel.z = THREE.MathUtils.damp(playerVel.z, 0, 14, dt);
        }

        if (isFlyMode) {
          const vSpeed = isBoostOrWalk ? 16.0 : 11.0;
          let targetVy = 0;
          if (keys['Space']) targetVy += vSpeed;
          if (keys['KeyC'] || keys['ControlLeft']) targetVy -= vSpeed;
          playerVel.y = THREE.MathUtils.damp(playerVel.y, targetVy, 12, dt);
        }
      } else {
        playerVel.x = THREE.MathUtils.damp(playerVel.x, 0, 12, dt);
        playerVel.z = THREE.MathUtils.damp(playerVel.z, 0, 12, dt);
        if (isFlyMode) {
          playerVel.y = THREE.MathUtils.damp(playerVel.y, 0, 12, dt);
        }
      }

      playerPos.x += playerVel.x * dt;
      resolveHorizontal(playerPos);
      playerPos.z += playerVel.z * dt;
      resolveHorizontal(playerPos);

      if (isFlyMode) {
        playerPos.x = THREE.MathUtils.clamp(playerPos.x, -82.5, 82.5);
        playerPos.z = THREE.MathUtils.clamp(playerPos.z, -82.5, 82.5);
        playerPos.y += playerVel.y * dt;
        const supportY = getSupportHeight(playerPos.x, playerPos.z, playerPos.y);
        if (playerPos.y < supportY) {
          playerPos.y = supportY;
          if (playerVel.y < 0) playerVel.y = 0;
        }
        if (playerPos.y > 44) {
          playerPos.y = 44;
          if (playerVel.y > 0) playerVel.y = 0;
        }
        grounded = false;
      } else {
        playerVel.y -= GRAVITY * dt;
        playerPos.y += playerVel.y * dt;
        const supportY = getSupportHeight(playerPos.x, playerPos.z, playerPos.y);
        if (playerPos.y <= supportY) {
          playerPos.y = supportY;
          playerVel.y = 0;
          grounded = true;
        } else {
          grounded = false;
        }
      }

      currentZone = tacticalMap.zoneResolver(playerPos.x, playerPos.z);

      // Dynamic crosshair spread calculation
      const targetSpread =
        (isFlyMode ? 3.5 : !grounded ? 16 : 0) +
        moveLen * (isFlyMode ? 0.65 : 1.45) +
        recoilPitch * 180 +
        (isCrouching ? -2 : 0);
      currentSpread = THREE.MathUtils.damp(currentSpread, Math.max(0, targetSpread), 14, dt);

      // Smooth recoil, strafe roll, FOV scope, and weapon sway
      recoilPitch = THREE.MathUtils.damp(recoilPitch, 0, 10, dt);
      recoilYaw = THREE.MathUtils.damp(recoilYaw, 0, 10, dt);
      recoilZ = THREE.MathUtils.damp(recoilZ, 0, 14, dt);
      recoilRotX = THREE.MathUtils.damp(recoilRotX, 0, 12, dt);
      equipAnim = THREE.MathUtils.damp(equipAnim, 0, 10, dt);
      slideBlowback = THREE.MathUtils.damp(slideBlowback, 0, 22, dt);

      swayTargetX = THREE.MathUtils.damp(swayTargetX, 0, 9, dt);
      swayTargetY = THREE.MathUtils.damp(swayTargetY, 0, 9, dt);
      swayX = THREE.MathUtils.damp(swayX, swayTargetX, 14, dt);
      swayY = THREE.MathUtils.damp(swayY, swayTargetY, 14, dt);

      const targetRoll = isScoped ? 0 : -strafeInput * 0.018;
      cameraRoll = THREE.MathUtils.damp(cameraRoll, targetRoll, 10, dt);

      const targetFov = isScoped ? 24 : 76;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 18, dt);
        camera.updateProjectionMatrix();
      }

      if (grounded && moveLen > 0.8) {
        walkBobTime += dt * moveLen * 1.45;
      }
      const bobWeight = THREE.MathUtils.clamp(moveLen / 7, 0, 1);
      const bobY = grounded ? Math.sin(walkBobTime) * 0.028 * bobWeight : 0;
      const bobX = grounded ? Math.cos(walkBobTime * 0.5) * 0.018 * bobWeight : 0;
      const breathX = Math.sin(idleTime * 1.6) * 0.0025;
      const breathY = Math.cos(idleTime * 3.2) * 0.002;

      explosionShake = THREE.MathUtils.damp(explosionShake, 0, 8.5, dt);
      const shakeX = explosionShake > 0.01 ? (Math.random() - 0.5) * explosionShake * 0.09 : 0;
      const shakeY = explosionShake > 0.01 ? (Math.random() - 0.5) * explosionShake * 0.09 : 0;
      const shakeRot = explosionShake > 0.01 ? (Math.random() - 0.5) * explosionShake * 0.055 : 0;

      camera.position.set(
        playerPos.x + shakeX,
        playerPos.y + currentEyeHeight + bobY + shakeY,
        playerPos.z,
      );
      _euler.set(pitch + recoilPitch + shakeRot, yaw + recoilYaw, cameraRoll + shakeRot * 0.8, 'YXZ');
      camera.quaternion.setFromEuler(_euler);

      // Weapon animations
      let extraPosX = 0;
      let extraPosY = -equipAnim * 0.24;
      let extraPosZ = equipAnim * 0.14;
      let extraRotX = -equipAnim * 0.35;
      let extraRotY = equipAnim * (currentSlot === 3 ? 1.4 : 0.2);
      let extraRotZ = equipAnim * 0.28 - strafeInput * 0.04;

      let boltCycleActive = false;
      let boltPullAmount = 0;
      if (boltCycleTimer > 0) {
        boltCycleTimer = Math.max(0, boltCycleTimer - dt);
        const progress = 1 - boltCycleTimer / 0.92;
        if (progress > 0.2 && progress < 0.88) {
          boltCycleActive = true;
          const cycle = Math.sin(((progress - 0.2) / 0.68) * Math.PI);
          boltPullAmount = cycle;
          if (!shellEjectedForShot && progress > 0.48) {
            shellEjectedForShot = true;
            ejectBrassShell();
          }
          extraRotZ -= cycle * 0.22;
          extraRotY += cycle * 0.12;
          extraPosY -= cycle * 0.02;
          viewmodels.parts.sniperBolt.rotation.z = -cycle * 0.72;
          viewmodels.parts.sniperBolt.position.z = 0.07 + cycle * 0.11;
        } else {
          viewmodels.parts.sniperBolt.rotation.z = 0;
          viewmodels.parts.sniperBolt.position.z = 0.07;
        }
      } else {
        viewmodels.parts.sniperBolt.rotation.z = 0;
        viewmodels.parts.sniperBolt.position.z = 0.07;
      }

      viewmodels.parts.pistolSlide.position.z = slideBlowback * 0.055;

      let reloadNorm = 0;
      let reloadMagDrop = 0;
      if (isReloading) {
        reloadNorm = THREE.MathUtils.clamp(reloadElapsed / reloadDuration, 0, 1);
        const tiltWave = Math.sin(reloadNorm * Math.PI);
        reloadMagDrop =
          reloadNorm < 0.5
            ? Math.sin((reloadNorm / 0.5) * Math.PI * 0.5)
            : Math.cos(((reloadNorm - 0.5) / 0.5) * Math.PI * 0.5);

        extraPosY -= tiltWave * 0.08;
        extraRotX -= tiltWave * 0.25;
        extraRotZ += tiltWave * 0.42;

        if (currentSlot === 1) {
          viewmodels.parts.sniperMag.position.y = -0.085 - reloadMagDrop * 0.19;
        } else if (currentSlot === 2) {
          viewmodels.parts.pistolMag.position.y = -reloadMagDrop * 0.18;
          viewmodels.parts.pistolMag.position.z = reloadMagDrop * 0.04;
          if (reloadNorm > 0.75) {
            const rack = Math.sin(((reloadNorm - 0.75) / 0.25) * Math.PI);
            viewmodels.parts.pistolSlide.position.z = rack * 0.05;
          }
        }
      } else {
        viewmodels.parts.sniperMag.position.y = -0.085;
        viewmodels.parts.pistolMag.position.set(0, 0, 0);
      }

      if (knifeAnimTimer > 0) {
        knifeAnimTimer = Math.max(0, knifeAnimTimer - dt);
        const p = 1 - knifeAnimTimer / knifeAnimDuration;
        if (knifeHeavyMode) {
          const thrust =
            p < 0.28
              ? -Math.sin((p / 0.28) * Math.PI * 0.5) * 0.08
              : Math.sin(((p - 0.28) / 0.72) * Math.PI) * 0.28;
          extraPosZ -= thrust;
          extraPosX -= Math.max(0, thrust) * 0.35;
          extraRotX -= Math.max(0, thrust) * 1.4;
          extraRotZ += Math.max(0, thrust) * 1.2;
        } else {
          const swing = Math.sin(p * Math.PI);
          const sweep = (p - 0.35) * 2.1;
          extraPosX -= swing * 0.24;
          extraPosZ -= swing * 0.14;
          extraPosY -= swing * 0.04;
          extraRotY += sweep * 0.95 * swing;
          extraRotX -= swing * 0.55;
          extraRotZ += swing * 0.85;
        }
      }

      let throwProgress = 0;
      if (grenadeThrowTimer > 0) {
        grenadeThrowTimer = Math.max(0, grenadeThrowTimer - dt);
        throwProgress = 1 - grenadeThrowTimer / 0.42;
        const whip = Math.sin(throwProgress * Math.PI);
        extraPosZ -= whip * 0.22;
        extraPosY -= whip * 0.06;
        extraRotX -= whip * 0.65;
        viewmodels.parts.grenadePinRing.position.x = -0.022 - whip * 0.05;
      } else {
        viewmodels.parts.grenadePinRing.position.x = -0.022;
      }

      if (currentSlot === 4 && localTeam === 'T') {
        const pulseRate = bombState === 'planting' ? 14 : 2.5;
        const blinkOn = Math.sin(idleTime * pulseRate) > 0;
        viewmodels.parts.c4LedMat.color.setHex(blinkOn ? 0xef4444 : 0x450a0a);
      }

      // First-Person Hands & Arms Pose Interpolation per Slot
      let lx = -0.025;
      let ly = -0.065;
      let lz = -0.17;
      let lrx = 0.14;
      let lry = -0.38;
      let lrz = 0.22;

      let rx = 0.025;
      let ry = -0.06;
      let rz = 0.14;
      let rrx = 0.08;
      let rry = 0.14;
      let rrz = -0.12;

      if (currentSlot === 1) {
        if (isReloading) {
          ly = -0.095 - reloadMagDrop * 0.19;
          lz = -0.03;
          lry = -0.25;
        }
        if (boltCycleActive) {
          rx = -0.055;
          ry = 0.03;
          rz = 0.07 + boltPullAmount * 0.11;
          rrz = -0.32;
        }
      } else if (currentSlot === 2) {
        rx = 0.015;
        ry = -0.07;
        rz = 0.07;
        rrx = 0.16;
        rry = 0.1;
        rrz = -0.1;

        lx = -0.035;
        ly = -0.08;
        lz = 0.04;
        lrx = 0.18;
        lry = -0.45;
        lrz = 0.24;

        if (isReloading) {
          if (reloadNorm <= 0.72) {
            ly = -0.1 - reloadMagDrop * 0.18;
            lz = 0.05 + reloadMagDrop * 0.04;
          } else {
            const rack = Math.sin(((reloadNorm - 0.72) / 0.28) * Math.PI);
            lx = -0.03;
            ly = 0.02;
            lz = -0.02 + rack * 0.05;
          }
        }
      } else if (currentSlot === 3) {
        rx = -0.035;
        ry = -0.035;
        rz = 0.1;
        rrx = 0.26;
        rry = 0.34;
        rrz = -0.22;

        lx = -0.33;
        ly = -0.12;
        lz = 0.05;
        lrx = 0.12;
        lry = -0.32;
        lrz = 0.36;
      } else if (currentSlot === 4) {
        lx = -0.23;
        ly = -0.055;
        lz = 0.07;
        lrx = 0.24;
        lry = -0.34;
        lrz = 0.24;

        rx = -0.045;
        ry = 0.02;
        rz = 0.06;
        rrx = 0.34;
        rry = 0.24;
        rrz = -0.2;

        if (bombState === 'planting' || defuseProgress > 0) {
          rx += Math.sin(idleTime * 18) * 0.028;
          ry -= Math.abs(Math.cos(idleTime * 18)) * 0.024;
          rz += Math.cos(idleTime * 13) * 0.02;
        }
      } else if (currentSlot === 5) {
        rx = -0.065;
        ry = -0.05;
        rz = 0.045;
        rrx = 0.18;
        rry = 0.15;
        rrz = -0.14;

        lx = -0.19;
        ly = 0.01;
        lz = 0.01;
        lrx = 0.14;
        lry = -0.42;
        lrz = 0.25;

        if (throwProgress > 0) {
          const pull = Math.sin(throwProgress * Math.PI);
          lx -= pull * 0.12;
          rz += throwProgress < 0.4 ? throwProgress * 0.22 : -(throwProgress - 0.4) * 0.36;
          rrx -= throwProgress * 0.65;
        }
      }

      const armL = viewmodels.arms.left.group;
      const armR = viewmodels.arms.right.group;
      armL.position.x = THREE.MathUtils.damp(armL.position.x, lx, 20, dt);
      armL.position.y = THREE.MathUtils.damp(armL.position.y, ly, 20, dt);
      armL.position.z = THREE.MathUtils.damp(armL.position.z, lz, 20, dt);
      armL.rotation.x = THREE.MathUtils.damp(armL.rotation.x, lrx, 20, dt);
      armL.rotation.y = THREE.MathUtils.damp(armL.rotation.y, lry, 20, dt);
      armL.rotation.z = THREE.MathUtils.damp(armL.rotation.z, lrz, 20, dt);

      armR.position.x = THREE.MathUtils.damp(armR.position.x, rx, 20, dt);
      armR.position.y = THREE.MathUtils.damp(armR.position.y, ry, 20, dt);
      armR.position.z = THREE.MathUtils.damp(armR.position.z, rz, 20, dt);
      armR.rotation.x = THREE.MathUtils.damp(armR.rotation.x, rrx, 20, dt);
      armR.rotation.y = THREE.MathUtils.damp(armR.rotation.y, rry, 20, dt);
      armR.rotation.z = THREE.MathUtils.damp(armR.rotation.z, rrz, 20, dt);

      viewmodels.root.visible = !isScoped && hp > 0;
      viewmodels.arms.container.visible = !isScoped && hp > 0;

      viewmodels.root.position.set(
        0.28 + swayX + bobX * 0.8 + breathX + extraPosX,
        -0.24 + swayY - bobY * 0.65 + breathY + extraPosY,
        -0.48 + recoilZ + extraPosZ,
      );
      viewmodels.root.rotation.set(
        recoilRotX + swayY * 1.8 + extraRotX,
        swayX * 1.6 + extraRotY,
        -swayX * 2.2 + extraRotZ,
      );

      // Update Grenades & Smoke Clouds
      for (let i = grenades.length - 1; i >= 0; i--) {
        const g = grenades[i];
        g.fuse -= dt;
        g.vel.y -= 18 * dt;
        g.mesh.position.addScaledVector(g.vel, dt);
        g.mesh.rotation.x += dt * 7.5;
        g.mesh.rotation.z += dt * 5.2;
        bounceGrenadeWalls(g);
        const floorH = getSupportHeight(g.mesh.position.x, g.mesh.position.z, g.mesh.position.y);
        if (g.mesh.position.y <= floorH + 0.075) {
          g.mesh.position.y = floorH + 0.075;
          if (Math.abs(g.vel.y) > 2.2) {
            soundFX.playMechanicalClick(720, 0.04);
          }
          g.vel.y *= -0.42;
          g.vel.x *= 0.62;
          g.vel.z *= 0.62;
        }

        if (g.fuse <= 0) {
          const pos = g.mesh.position.clone();
          if (g.type === 'he') {
            spawnExplosion(pos, 1.0);
            if (!g.isRemote) {
              tacticalMap.barrels.forEach((barrel) => {
                if (!barrel.exploded && barrel.position.distanceTo(pos) < 6.8) {
                  detonateBarrel(barrel.id, true);
                }
              });
              if (currentMode === 'training') {
                bots.forEach((b) => {
                  if (!b.alive) return;
                  const dist = b.group.position.distanceTo(pos);
                  if (dist < 7.8) {
                    const dmg = Math.round(95 * (1 - dist / 7.8));
                    if (dmg > 5) applyBotDamage(b, dmg, false, 'Граната HE');
                  }
                });
              } else {
                for (const rp of remotePlayers.values()) {
                  if (!rp.alive || rp.team === localTeam) continue;
                  const dist = rp.group.position.distanceTo(pos);
                  if (dist < 7.8) {
                    const dmg = Math.round(95 * (1 - dist / 7.8));
                    if (dmg > 5) {
                      const z = tacticalMap.zoneResolver(rp.group.position.x, rp.group.position.z);
                      mpClient.sendHit(rp.id, dmg, false, 'Граната HE', z, 0.72);
                    }
                  }
                }
              }
            }
          } else if (g.type === 'smoke') {
            soundFX.playSmokeHiss();
            const smokeGroup = new THREE.Group();
            smokeGroup.position.copy(pos);
            for (let k = 0; k < 6; k++) {
              const puff = new THREE.Mesh(smokePuffGeo, smokePuffMat);
              puff.position.set(
                (Math.random() - 0.5) * 2.6,
                0.8 + Math.random() * 1.4,
                (Math.random() - 0.5) * 2.6,
              );
              smokeGroup.add(puff);
            }
            scene.add(smokeGroup);
            smokeClouds.push({ mesh: smokeGroup, position: pos, radius: 3.4, life: 12.0 });
          } else {
            if (currentMode === 'training') {
              bots.forEach((b) => {
                if (!b.alive) return;
                if (b.group.position.distanceTo(pos) < 20) {
                  b.blindTimer = 4.2;
                }
              });
            }
            const pDist = camera.position.distanceTo(pos);
            let blindIntensity = 0;
            if (pDist < 36) {
              _rayOrigin.copy(camera.position);
              _rayDir.copy(pos).sub(camera.position);
              const len = _rayDir.length();
              if (len > 0.05) _rayDir.divideScalar(len);
              else _rayDir.set(0, 0, -1);

              raycaster.set(_rayOrigin, _rayDir);
              raycaster.near = 0.08;
              raycaster.far = Math.max(0.1, pDist - 0.15);
              const blocked = raycaster.intersectObjects(tacticalMap.shootableWorldMeshes, false).length > 0;

              if (!blocked) {
                camera.getWorldDirection(_forward);
                const dot = _forward.dot(_rayDir);
                const angleFactor = THREE.MathUtils.clamp((dot + 0.3) / 0.85, 0.45, 1.0);
                const distFactor = pDist <= 14 ? 1.0 : Math.max(0.35, 1 - (pDist - 14) / 22);
                blindIntensity = pDist <= 9 ? 1.0 : THREE.MathUtils.clamp(distFactor * angleFactor, 0.35, 1.0);
              } else if (pDist < 6) {
                blindIntensity = 0.32;
              }
            }
            soundFX.playFlashbang(Math.max(0.25, blindIntensity));
            spawnFlashPop(pos);
            if (blindIntensity > 0.05) {
              callbacksRef.current.onFlashScreen(blindIntensity);
            }
          }
          scene.remove(g.mesh);
          disposeObjectMaterials(g.mesh);
          grenades.splice(i, 1);
        }
      }

      // Update Active 3D Explosions (Fireball, Shockwave, Blast Light)
      for (let i = explosions.length - 1; i >= 0; i--) {
        const ex = explosions[i];
        ex.age += dt;
        const t = THREE.MathUtils.clamp(ex.age / ex.duration, 0, 1);
        const fast = Math.min(1, t * 2.8);

        ex.fireCore.scale.setScalar((0.3 + fast * 1.9) * ex.scale);
        ex.fireCoreMat.opacity = Math.max(0, 1 - t * 1.65);

        ex.fireOuter.scale.setScalar((0.45 + Math.pow(t, 0.55) * 2.85) * ex.scale);
        ex.fireOuterMat.opacity = Math.max(0, (1 - t) * 0.85);

        ex.shockRing.scale.setScalar((0.4 + Math.pow(t, 0.5) * 5.6) * ex.scale);
        ex.shockRingMat.opacity = Math.max(0, (1 - t) * 0.85);

        ex.light.intensity = 22 * ex.scale * Math.pow(Math.max(0, 1 - t * 1.2), 2);

        if (ex.age >= ex.duration) {
          scene.remove(ex.fireCore);
          scene.remove(ex.fireOuter);
          scene.remove(ex.shockRing);
          scene.remove(ex.light);
          ex.fireCoreMat.dispose();
          ex.fireOuterMat.dispose();
          ex.shockRingMat.dispose();
          explosions.splice(i, 1);
        }
      }

      // Update Blast Smoke Plume, Embers & Shrapnel Debris
      for (let i = blastParticles.length - 1; i >= 0; i--) {
        const bp = blastParticles[i];
        bp.life -= dt;
        const p = 1 - THREE.MathUtils.clamp(bp.life / bp.maxLife, 0, 1);

        bp.vel.y -= bp.gravity * dt;
        if (!bp.bounce) {
          bp.vel.x *= Math.max(0, 1 - dt * 1.4);
          bp.vel.z *= Math.max(0, 1 - dt * 1.4);
        }
        bp.mesh.position.addScaledVector(bp.vel, dt);
        bp.mesh.rotation.x += bp.rotVel.x * dt;
        bp.mesh.rotation.y += bp.rotVel.y * dt;
        bp.mesh.rotation.z += bp.rotVel.z * dt;

        if (bp.bounce) {
          const floorH = getSupportHeight(bp.mesh.position.x, bp.mesh.position.z, bp.mesh.position.y);
          if (bp.mesh.position.y <= floorH + 0.05) {
            bp.mesh.position.y = floorH + 0.05;
            bp.vel.y *= -0.35;
            bp.vel.x *= 0.65;
            bp.vel.z *= 0.65;
          }
        }

        const curScale = THREE.MathUtils.lerp(bp.startScale, bp.endScale, p);
        bp.mesh.scale.setScalar(curScale);
        bp.mat.opacity = bp.startOpacity * Math.max(0, 1 - Math.pow(p, 1.4));

        if (bp.life <= 0) {
          scene.remove(bp.mesh);
          bp.mat.dispose();
          blastParticles.splice(i, 1);
        }
      }

      for (let i = smokeClouds.length - 1; i >= 0; i--) {
        const s = smokeClouds[i];
        s.life -= dt;
        s.mesh.rotation.y += dt * 0.15;
        if (s.life < 1.5) {
          s.mesh.scale.setScalar(Math.max(0.05, s.life / 1.5));
        }
        if (s.life <= 0) {
          scene.remove(s.mesh);
          smokeClouds.splice(i, 1);
        }
      }

      if (currentMode === 'training') {
        // Neural Network Bot Combat AI (MLP 8->10->5, online adaptation, C4 rush)
        updateBotsCombat(
          bots,
          dt,
          playerPos,
          playerVel,
          yaw,
          hp > 0 && !roundBanner,
          bombState === 'planted' ? plantedWorldPos : null,
          tacticalMap.shootableWorldMeshes,
          tacticalMap.colliders,
          tacticalMap.ramps,
          smokeClouds,
          botDifficultyRef.current,
          (_bot, origin, target, hitPlayer, damage) => {
            soundFX.playPistolShot(0.42);
            const endPt = hitPlayer
              ? target
              : target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.5, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 2.5));
            spawnTracer(origin, endPt, 0xff7b54, 0.09);
            if (hitPlayer && hp > 0 && !roundBanner && !(godModeUnlockedRef.current && godModeActive)) {
              const rawDmg = damage;
              const absorbed = armor > 0 ? Math.round(rawDmg * 0.45) : 0;
              armor = Math.max(0, armor - absorbed);
              hp = Math.max(0, hp - (rawDmg - absorbed));
              soundFX.playPlayerHurt();
              callbacksRef.current.onPlayerHurt();
              if (hp <= 0) {
                finishRound('CT', 'Ви загинули в перестрілці');
              } else {
                pushHud();
              }
            }
          },
        );
      } else {
        // Multiplayer Remote Players Interpolation + 25Hz Net Position Sync
        updateRemotePlayersFrame(remotePlayers, dt, localTeam);
        netSyncAccum += dt;
        if (netSyncAccum >= 0.04) {
          netSyncAccum = 0;
          mpClient.sendMove(
            playerPos.x,
            playerPos.y,
            playerPos.z,
            yaw,
            pitch,
            isCrouching,
            currentSlot,
            Boolean(godModeUnlockedRef.current && godModeActive),
          );
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        pt.vel.y -= pt.gravity * dt;
        pt.mesh.position.addScaledVector(pt.vel, dt);
        pt.mesh.rotation.x += pt.rotVel.x * dt;
        pt.mesh.rotation.y += pt.rotVel.y * dt;
        pt.mesh.rotation.z += pt.rotVel.z * dt;
        if (pt.mesh.position.y < 0.02) {
          pt.mesh.position.y = 0.02;
          pt.vel.y *= -0.35;
          pt.vel.x *= 0.6;
          pt.vel.z *= 0.6;
        }
        const scale = THREE.MathUtils.clamp(pt.life / pt.maxLife, 0.05, 1);
        pt.mesh.scale.setScalar(scale);
        if (pt.life <= 0) {
          scene.remove(pt.mesh);
          particles.splice(i, 1);
        }
      }

      for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        tr.life -= dt;
        const mat = tr.line.material as THREE.LineBasicMaterial;
        mat.opacity = Math.max(0, tr.life * 6);
        if (tr.life <= 0) {
          scene.remove(tr.line);
          tr.line.geometry.dispose();
          mat.dispose();
          tracers.splice(i, 1);
        }
      }

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.12) {
        hudSyncAccum = 0;
        pushHud();
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      unsubscribeMpEvents();
      clearRemotePlayers();

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChangeEvt);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      if (document.pointerLockElement === canvas) {
        document.exitPointerLock();
      }

      clearRoundObjects();
      particles.forEach((p) => scene.remove(p.mesh));
      sparkGeo.dispose();
      sparkSandMat.dispose();
      sparkBloodMat.dispose();
      shellGeo.dispose();
      shellMat.dispose();
      grenadeCanisterGeo.dispose();
      grenadeBandGeo.dispose();
      grenadeCapGeo.dispose();
      explosionCoreGeo.dispose();
      shockRingGeo.dispose();
      scorchGeo.dispose();
      debrisGeo.dispose();
      emberGeo.dispose();
      blastSmokeGeo.dispose();
      scorchTex.dispose();
      smokePuffGeo.dispose();
      smokePuffMat.dispose();
      viewmodels.parts.c4ScreenMat.map?.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });

      Object.values(textures).forEach((tex) => tex.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return <div ref={containerRef} className="w-full h-full cursor-crosshair" />;
}
