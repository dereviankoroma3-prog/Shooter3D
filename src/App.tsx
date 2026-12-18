import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bomb,
  Check,
  CloudFog,
  Code2,
  Copy,
  Cpu,
  Crosshair,
  Feather,
  Flame,
  LogOut,
  Palette,
  Play,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Ticket,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HudSnapshot, KillFeedItem, TacticalViewport } from './components/TacticalViewport';
import { PythonCodeModal } from './components/PythonCodeModal';
import { BuyItemId, BuyMenuModal } from './components/BuyMenuModal';
import { SkinsModal } from './components/SkinsModal';
import { PromoModal } from './components/PromoModal';
import { GameWebsite } from './components/GameWebsite';
import { MapId, MAPS_META } from './game/map';
import {
  BOT_DIFFICULTIES,
  BotDifficultyId,
  getBotDifficultyConfig,
} from './game/botNeuralNet';
import { WEAPON_CONFIGS, WeaponSlot } from './game/weapons';
import { PRIMARY_WEAPONS, SECONDARY_WEAPONS } from './game/weaponCatalog';
import { soundFX } from './game/sound';
import {
  DEFAULT_LOADOUT,
  getCharacterSkin,
  getWeaponSkin,
  PlayerLoadout,
} from './game/skins';
import { GameMode, RoomSnapshot, TeamId } from './game/multiplayerTypes';
import { ConnectionStatus, mpClient } from './game/multiplayerClient';

const LOADOUT_STORAGE_KEY = 'cs2_tactical_loadout_v1';
const PROMO_STORAGE_KEY = 'cs2_tactical_promos_v1';
const BOT_DIFFICULTY_STORAGE_KEY = 'cs2_tactical_bot_diff_v1';

function loadSavedBotDifficulty(): BotDifficultyId {
  try {
    const raw = localStorage.getItem(BOT_DIFFICULTY_STORAGE_KEY);
    if (raw === 'easy' || raw === 'medium' || raw === 'hard' || raw === 'neuro') {
      return raw;
    }
    return 'medium';
  } catch {
    return 'medium';
  }
}

interface SavedPromos {
  flyUnlocked: boolean;
  godModeUnlocked: boolean;
}

function loadSavedPromos(): SavedPromos {
  try {
    const raw = localStorage.getItem(PROMO_STORAGE_KEY);
    if (!raw) return { flyUnlocked: false, godModeUnlocked: false };
    const parsed = JSON.parse(raw) as { flyUnlocked?: unknown; godModeUnlocked?: unknown };
    return {
      flyUnlocked: parsed.flyUnlocked === true,
      godModeUnlocked: parsed.godModeUnlocked === true,
    };
  } catch {
    return { flyUnlocked: false, godModeUnlocked: false };
  }
}

function loadSavedLoadout(): PlayerLoadout {
  try {
    const raw = localStorage.getItem(LOADOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_LOADOUT;
    const parsed = JSON.parse(raw) as Partial<PlayerLoadout>;
    return {
      nickname:
        typeof parsed.nickname === 'string' && parsed.nickname.trim()
          ? parsed.nickname.slice(0, 18)
          : DEFAULT_LOADOUT.nickname,
      characterSkin: parsed.characterSkin ?? DEFAULT_LOADOUT.characterSkin,
      weaponSkins: {
        1: parsed.weaponSkins?.[1] ?? DEFAULT_LOADOUT.weaponSkins[1],
        2: parsed.weaponSkins?.[2] ?? DEFAULT_LOADOUT.weaponSkins[2],
        3: parsed.weaponSkins?.[3] ?? DEFAULT_LOADOUT.weaponSkins[3],
      },
    };
  } catch {
    return DEFAULT_LOADOUT;
  }
}

const INITIAL_HUD: HudSnapshot = {
  mapId: 'sandstone',
  mode: 'training',
  team: 'T',
  slot: 1,
  primaryWeapon: 'aw9',
  secondaryWeapon: 'p226',
  scoped: false,
  reloading: false,
  crouching: false,
  flyActive: false,
  godMode: false,
  ammo: {
    1: { mag: WEAPON_CONFIGS[1].magSize, reserve: WEAPON_CONFIGS[1].reserveStart },
    2: { mag: WEAPON_CONFIGS[2].magSize, reserve: WEAPON_CONFIGS[2].reserveStart },
  },
  hp: 100,
  armor: 100,
  money: 1600,
  heCount: 1,
  smokeCount: 1,
  flashCount: 1,
  kills: 0,
  headshots: 0,
  damageDealt: 0,
  round: 1,
  tScore: 0,
  ctScore: 0,
  roundTime: 105,
  bombState: 'idle',
  bombTimer: 40,
  plantProgress: 0,
  plantCode: '',
  defuseProgress: 0,
  nearPlantedBomb: false,
  nearbySite: null,
  plantedSite: null,
  botsAlive: 5,
  botsTotal: 5,
  botDifficulty: 'medium',
  neuralGen: 1,
  tAlive: 1,
  ctAlive: 5,
  roundBanner: null,
  zone: 'База T',
  crosshairSpread: 0,
  activeGrenade: 'he',
  c4Available: true,
};

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export default function App() {
  const [inArena, setInArena] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>('training');
  const [selectedMap, setSelectedMap] = useState<MapId>('sandstone');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficultyId>(loadSavedBotDifficulty);
  const [selectedSlot, setSelectedSlot] = useState<WeaponSlot>(1);
  const [loadout, setLoadout] = useState<PlayerLoadout>(loadSavedLoadout);
  const [preferredTeam, setPreferredTeam] = useState<TeamId>('T');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [mpState, setMpState] = useState<{
    status: ConnectionStatus;
    playerId: string | null;
    room: RoomSnapshot | null;
    error: string | null;
  }>(() => mpClient.getSnapshot());

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isLocked, setIsLocked] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [skinsModalOpen, setSkinsModalOpen] = useState(false);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [flyUnlocked, setFlyUnlocked] = useState<boolean>(() => loadSavedPromos().flyUnlocked);
  const [godModeUnlocked, setGodModeUnlocked] = useState<boolean>(() => loadSavedPromos().godModeUnlocked);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [buyRequest, setBuyRequest] = useState<{ item: BuyItemId; token: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const [hitMarker, setHitMarker] = useState<{ active: boolean; headshot: boolean }>({
    active: false,
    headshot: false,
  });
  const [hurtOverlay, setHurtOverlay] = useState<{
    vignette: number;
    splatters: Array<{
      id: number;
      x: number;
      y: number;
      scale: number;
      rotation: number;
      variant: 0 | 1 | 2 | 3;
      opacity: number;
    }>;
  }>({ vignette: 0, splatters: [] });
  const [flashAlpha, setFlashAlpha] = useState(0);
  const [killFeed, setKillFeed] = useState<KillFeedItem[]>([]);
  const [webglError, setWebglError] = useState('');
  const [lockToken, setLockToken] = useState(0);

  useEffect(() => {
    const unsub = mpClient.subscribeState((next) => {
      setMpState(next);
      if (next.room) {
        setSelectedMap(next.room.mapId);
      }
    });
    return unsub;
  }, []);

  const handleBotDifficultyChange = useCallback((next: BotDifficultyId) => {
    setBotDifficulty(next);
    try {
      localStorage.setItem(BOT_DIFFICULTY_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleLoadoutChange = useCallback((next: PlayerLoadout) => {
    setLoadout(next);
    try {
      localStorage.setItem(LOADOUT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    mpClient.updateLoadout(next);
  }, []);

  const handleHudUpdate = useCallback((next: HudSnapshot) => {
    setHud(next);
    setSelectedSlot(next.slot);
  }, []);

  const handleHitMarker = useCallback((headshot: boolean) => {
    setHitMarker({ active: true, headshot });
    window.setTimeout(() => {
      setHitMarker((prev) => ({ ...prev, active: false }));
    }, 130);
  }, []);

  const hurtStateRef = useRef<{
    rafId: number;
    nextId: number;
    vignetteStart: number;
    splatters: Array<{
      id: number;
      x: number;
      y: number;
      scale: number;
      rotation: number;
      variant: 0 | 1 | 2 | 3;
      createdAt: number;
    }>;
  }>({
    rafId: 0,
    nextId: 1,
    vignetteStart: 0,
    splatters: [],
  });

  const handlePlayerHurt = useCallback(() => {
    const now = performance.now();
    const st = hurtStateRef.current;
    st.vignetteStart = now;

    // Spawn 3 organic red blood splatter clusters biased toward screen edges (leaving center crosshair clear)
    for (let i = 0; i < 3; i++) {
      const edge = Math.floor(Math.random() * 4);
      let x = 50;
      let y = 50;
      if (edge === 0) {
        x = 6 + Math.random() * 88;
        y = 5 + Math.random() * 20;
      } else if (edge === 1) {
        x = 6 + Math.random() * 88;
        y = 75 + Math.random() * 20;
      } else if (edge === 2) {
        x = 4 + Math.random() * 20;
        y = 8 + Math.random() * 84;
      } else {
        x = 76 + Math.random() * 20;
        y = 8 + Math.random() * 84;
      }
      st.splatters.push({
        id: st.nextId++,
        x,
        y,
        scale: 0.78 + Math.random() * 0.62,
        rotation: Math.random() * 360,
        variant: (Math.floor(Math.random() * 4) as 0 | 1 | 2 | 3),
        createdAt: now,
      });
    }
    if (st.splatters.length > 12) {
      st.splatters = st.splatters.slice(-12);
    }

    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
    }

    const SPLATTER_LIFE_MS = 1500;
    const VIGNETTE_LIFE_MS = 450;

    const step = (ts: number) => {
      const vElapsed = ts - st.vignetteStart;
      const vignette = vElapsed < VIGNETTE_LIFE_MS ? Math.max(0, 0.7 * (1 - vElapsed / VIGNETTE_LIFE_MS)) : 0;

      const active: typeof st.splatters = [];
      const rendered: Array<{
        id: number;
        x: number;
        y: number;
        scale: number;
        rotation: number;
        variant: 0 | 1 | 2 | 3;
        opacity: number;
      }> = [];

      for (const s of st.splatters) {
        const age = ts - s.createdAt;
        if (age < SPLATTER_LIFE_MS) {
          active.push(s);
          // Hold clearly for 350ms, then smoothly fade to 0 at 1500ms
          const fadeT = age <= 350 ? 0 : (age - 350) / (SPLATTER_LIFE_MS - 350);
          const opacity = 0.88 * Math.pow(1 - fadeT, 1.35);
          rendered.push({
            id: s.id,
            x: s.x,
            y: s.y,
            scale: s.scale,
            rotation: s.rotation,
            variant: s.variant,
            opacity,
          });
        }
      }

      st.splatters = active;
      setHurtOverlay({ vignette, splatters: rendered });

      if (active.length > 0 || vignette > 0) {
        st.rafId = requestAnimationFrame(step);
      } else {
        st.rafId = 0;
      }
    };

    st.rafId = requestAnimationFrame(step);
  }, []);

  const flashAnimRef = useRef<{
    rafId: number;
    peak: number;
    holdUntil: number;
    fadeEnd: number;
  } | null>(null);

  useEffect(() => {
    const hurtRef = hurtStateRef.current;
    return () => {
      if (hurtRef.rafId) {
        cancelAnimationFrame(hurtRef.rafId);
      }
      if (flashAnimRef.current) {
        cancelAnimationFrame(flashAnimRef.current.rafId);
      }
    };
  }, []);

  const handleFlashScreen = useCallback((intensity: number) => {
    const peak = Math.max(0.25, Math.min(1, intensity));
    const now = performance.now();
    const holdMs = peak >= 0.85 ? 1750 : 450 * peak;
    const fadeMs = 950 + peak * 750;

    if (flashAnimRef.current) {
      cancelAnimationFrame(flashAnimRef.current.rafId);
    }

    const state = {
      rafId: 0,
      peak,
      holdUntil: now + holdMs,
      fadeEnd: now + holdMs + fadeMs,
    };
    flashAnimRef.current = state;
    setFlashAlpha(peak);

    const step = (ts: number) => {
      if (ts < state.holdUntil) {
        setFlashAlpha(state.peak);
        state.rafId = requestAnimationFrame(step);
      } else if (ts < state.fadeEnd) {
        const t = (ts - state.holdUntil) / (state.fadeEnd - state.holdUntil);
        setFlashAlpha(state.peak * Math.pow(1 - t, 1.5));
        state.rafId = requestAnimationFrame(step);
      } else {
        setFlashAlpha(0);
        flashAnimRef.current = null;
      }
    };

    state.rafId = requestAnimationFrame(step);
  }, []);

  const handleKill = useCallback((item: KillFeedItem) => {
    setKillFeed((prev) => [item, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setKillFeed((prev) => prev.filter((k) => k.id !== item.id));
    }, 4000);
  }, []);

  const toggleMute = () => {
    const next = !muted;
    soundFX.muted = next;
    setMuted(next);
  };

  const openCodeModal = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    setBuyModalOpen(false);
    setSkinsModalOpen(false);
    setPromoModalOpen(false);
    setCodeModalOpen(true);
  };

  const openBuyModal = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    setCodeModalOpen(false);
    setSkinsModalOpen(false);
    setPromoModalOpen(false);
    setBuyModalOpen(true);
  }, []);

  const openSkinsModal = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    setCodeModalOpen(false);
    setBuyModalOpen(false);
    setPromoModalOpen(false);
    setSkinsModalOpen(true);
  };

  const openPromoModal = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    setCodeModalOpen(false);
    setBuyModalOpen(false);
    setSkinsModalOpen(false);
    setPromoModalOpen(true);
  };

  const savePromos = (nextFly: boolean, nextGod: boolean) => {
    try {
      localStorage.setItem(
        PROMO_STORAGE_KEY,
        JSON.stringify({ flyUnlocked: nextFly, godModeUnlocked: nextGod }),
      );
    } catch {
      // Ignore storage errors
    }
  };

  const handleRedeemPromo = (rawCode: string): { ok: boolean; message: string } => {
    const clean = rawCode.trim();
    if (!clean) {
      return { ok: false, message: 'Введіть промокод.' };
    }
    if (clean === '4445') {
      const already = flyUnlocked;
      setFlyUnlocked(true);
      savePromos(true, godModeUnlocked);
      return {
        ok: true,
        message: already
          ? 'Промокод 4445 вже активовано — функція Fly доступна (клавіша Num).'
          : 'Промокод 4445 активовано! Функцію Fly розблоковано — перемикайте клавішею Num.',
      };
    }
    if (clean === '2027') {
      const already = godModeUnlocked;
      setGodModeUnlocked(true);
      savePromos(flyUnlocked, true);
      return {
        ok: true,
        message: already
          ? 'Промокод 2027 вже активовано — безкінечне HP активне.'
          : 'Промокод 2027 активовано! Безкінечне HP увімкнено.',
      };
    }
    return { ok: false, message: 'Невірний промокод. Перевірте код і спробуйте ще раз.' };
  };

  const handleBuyItem = (item: BuyItemId) => {
    setBuyRequest((prev) => ({ item, token: (prev?.token ?? 0) + 1 }));
  };

  const handleSelectMode = (mode: GameMode) => {
    setGameMode(mode);
    mpClient.clearError();
    if (mode === 'match') {
      mpClient.connect();
    }
  };

  const handleCreateRoom = () => {
    setGameMode('match');
    mpClient.createRoom(selectedMap, preferredTeam, loadout);
  };

  const handleJoinRoom = () => {
    const clean = joinCodeInput.trim().toUpperCase();
    if (!clean) return;
    setGameMode('match');
    mpClient.joinRoom(clean, preferredTeam, loadout);
  };

  const handleCopyRoomCode = async () => {
    if (!mpState.room) return;
    try {
      await navigator.clipboard.writeText(mpState.room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleStartTraining = (mapOverride?: MapId) => {
    if (mapOverride) setSelectedMap(mapOverride);
    setGameMode('training');
    setWebglError('');
    setInArena(true);
    window.setTimeout(() => setLockToken((t) => t + 1), 60);
  };

  const handleStartMatch = () => {
    if (!mpState.room) return;
    setGameMode('match');
    setWebglError('');
    setInArena(true);
    window.setTimeout(() => setLockToken((t) => t + 1), 60);
  };

  const handleExitToWebsite = () => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    setScoreboardOpen(false);
    setBuyModalOpen(false);
    setPromoModalOpen(false);
    setIsLocked(false);
    setFlashAlpha(0);
    setInArena(false);
  };

  const totalGrenades = hud.heCount + hud.smokeCount + hud.flashCount;
  const activeGrenadeLabel =
    hud.activeGrenade === 'he'
      ? 'Осколкова (HE)'
      : hud.activeGrenade === 'smoke'
        ? 'Димова граната'
        : 'Світлошумова';

  const ammoText =
    hud.slot === 3
      ? 'Ближній бій'
      : hud.slot === 4
        ? hud.team === 'CT'
          ? 'Саперний набір'
          : hud.c4Available
            ? 'Готова до закладення'
            : 'C4 закладено'
        : hud.slot === 5
          ? totalGrenades > 0
            ? activeGrenadeLabel
            : 'Немає гранат'
          : hud.reloading
            ? 'Перезарядка...'
            : `${hud.ammo[hud.slot].mag} / ${hud.ammo[hud.slot].reserve}`;

  const currentMapMeta = MAPS_META.find((m) => m.id === selectedMap) ?? MAPS_META[0];
  const anyModalOpen = codeModalOpen || buyModalOpen || skinsModalOpen || promoModalOpen;
  const crosshairGap = 4 + Math.min(18, Math.round(hud.crosshairSpread));
  const activeCharSkin = getCharacterSkin(loadout.characterSkin);
  const activeWeaponSkin =
    hud.slot === 1 || hud.slot === 2 || hud.slot === 3
      ? getWeaponSkin(loadout.weaponSkins[hud.slot])
      : null;

  const roomPlayers = mpState.room?.players ?? [];
  const tPlayers = roomPlayers.filter((p) => p.team === 'T');
  const ctPlayers = roomPlayers.filter((p) => p.team === 'CT');
  const isHost = Boolean(mpState.room && mpState.playerId && mpState.room.hostId === mpState.playerId);

  return (
    <>
      {!inArena ? (
        <GameWebsite
          gameMode={gameMode}
          selectedMap={selectedMap}
          preferredTeam={preferredTeam}
          joinCodeInput={joinCodeInput}
          copiedCode={copiedCode}
          loadout={loadout}
          flyUnlocked={flyUnlocked}
          godModeUnlocked={godModeUnlocked}
          botDifficulty={botDifficulty}
          mpState={mpState}
          onSelectMode={handleSelectMode}
          onSelectMap={setSelectedMap}
          onSelectTeam={setPreferredTeam}
          onSelectBotDifficulty={handleBotDifficultyChange}
          onJoinCodeChange={setJoinCodeInput}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onCopyRoomCode={handleCopyRoomCode}
          onSwitchRoomTeam={(team) => mpClient.switchTeam(team)}
          onSetRoomMap={(mapId) => mpClient.setRoomMap(mapId)}
          onLeaveRoom={() => mpClient.leaveRoom()}
          onPlayTraining={handleStartTraining}
          onPlayMatch={handleStartMatch}
          onOpenSkins={openSkinsModal}
          onOpenPython={openCodeModal}
          onOpenPromos={openPromoModal}
        />
      ) : (
        <div className="fixed inset-0 z-40 bg-stone-950 overflow-hidden select-none">
          {/* Full-Viewport 3D FPS Scene */}
          <TacticalViewport
            mapId={selectedMap}
            gameMode={gameMode}
            loadout={loadout}
            room={mpState.room}
            localPlayerId={mpState.playerId}
            activeSlot={selectedSlot}
            isModalOpen={anyModalOpen}
            flyUnlocked={flyUnlocked}
            godModeUnlocked={godModeUnlocked}
            botDifficulty={botDifficulty}
            buyRequest={buyRequest}
            onPointerLockChange={setIsLocked}
            onHudUpdate={handleHudUpdate}
            onHitMarker={handleHitMarker}
            onKill={handleKill}
            onPlayerHurt={handlePlayerHurt}
            onFlashScreen={handleFlashScreen}
            onOpenBuyMenu={openBuyModal}
            onToggleScoreboard={setScoreboardOpen}
            onWebglError={setWebglError}
            lockRequestToken={lockToken}
          />

          {/* Hurt Blood Splatters & Vignette (1.5s fade) */}
          {(hurtOverlay.vignette > 0 || hurtOverlay.splatters.length > 0) && (
            <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
              {hurtOverlay.vignette > 0 && (
                <div
                  className="absolute inset-0"
                  style={{
                    opacity: hurtOverlay.vignette,
                    background:
                      'radial-gradient(circle at center, transparent 42%, rgba(185, 28, 28, 0.65) 82%, rgba(127, 29, 29, 0.9) 100%)',
                  }}
                />
              )}
              {hurtOverlay.splatters.map((sp) => (
                <svg
                  key={sp.id}
                  viewBox="0 0 120 120"
                  className="absolute"
                  style={{
                    left: `${sp.x}%`,
                    top: `${sp.y}%`,
                    width: `${Math.round(130 * sp.scale)}px`,
                    height: `${Math.round(130 * sp.scale)}px`,
                    opacity: sp.opacity,
                    transform: `translate(-50%, -50%) rotate(${sp.rotation}deg)`,
                    filter: 'drop-shadow(0 0 6px rgba(127, 29, 29, 0.55))',
                  }}
                >
                  {sp.variant === 0 && (
                    <g fill="#b91c1c">
                      <path d="M58 26 C70 22, 82 34, 79 48 C88 53, 85 71, 72 76 C66 89, 46 86, 40 73 C27 68, 28 49, 40 42 C41 31, 49 28, 58 26 Z" />
                      <circle cx="93" cy="40" r="6" />
                      <circle cx="24" cy="65" r="5" />
                      <circle cx="77" cy="95" r="4.5" />
                      <circle cx="38" cy="20" r="3.5" />
                      <ellipse cx="95" cy="70" rx="7" ry="4" transform="rotate(28 95 70)" />
                    </g>
                  )}
                  {sp.variant === 1 && (
                    <g fill="#dc2626">
                      <path d="M48 32 C63 18, 86 29, 82 47 C95 57, 83 79, 67 74 C59 92, 34 84, 37 64 C22 54, 32 34, 48 32 Z" />
                      <circle cx="22" cy="36" r="5.5" />
                      <circle cx="96" cy="54" r="4" />
                      <circle cx="54" cy="100" r="5" />
                      <ellipse cx="86" cy="23" rx="6" ry="3.5" transform="rotate(-35 86 23)" />
                      <circle cx="25" cy="84" r="3.5" />
                    </g>
                  )}
                  {sp.variant === 2 && (
                    <g fill="#991b1b">
                      <path d="M62 24 C78 26, 88 43, 80 57 C90 69, 76 88, 60 81 C46 92, 29 77, 36 61 C24 47, 38 25, 62 24 Z" />
                      <circle cx="18" cy="52" r="4.5" />
                      <circle cx="97" cy="36" r="4.5" />
                      <circle cx="88" cy="88" r="6" />
                      <circle cx="41" cy="16" r="4" />
                      <ellipse cx="29" cy="91" rx="6.5" ry="3.5" transform="rotate(22 29 91)" />
                    </g>
                  )}
                  {sp.variant === 3 && (
                    <g fill="#b91c1c">
                      <path d="M53 28 C67 21, 86 35, 81 51 C92 60, 82 81, 65 78 C54 91, 32 82, 38 65 C22 56, 33 31, 53 28 Z" />
                      <circle cx="95" cy="64" r="5" />
                      <circle cx="19" cy="42" r="4" />
                      <circle cx="67" cy="14" r="4.5" />
                      <ellipse cx="43" cy="97" rx="7" ry="4" transform="rotate(-18 43 97)" />
                      <circle cx="90" cy="24" r="3.5" />
                    </g>
                  )}
                </svg>
              ))}
            </div>
          )}
          {flashAlpha > 0 && (
            <div
              className="pointer-events-none fixed inset-0 z-40 bg-white"
              style={{ opacity: flashAlpha }}
            />
          )}

          {/* WebGL Error Fallback */}
          {webglError && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-stone-950/95 p-6">
              <div className="max-w-md rounded-xl border border-stone-800 bg-stone-900 p-6 text-center">
                <h2 className="font-display text-xl font-bold text-stone-100">3D-рендеринг призупинено</h2>
                <p className="text-sm text-stone-400 mt-2">{webglError}</p>
                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleExitToWebsite}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-stone-800 text-stone-100 hover:bg-stone-700 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    На сайт
                  </button>
                  <button
                    type="button"
                    onClick={openCodeModal}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-amber-500 text-stone-950 hover:bg-amber-400 cursor-pointer"
                  >
                    <Code2 className="w-4 h-4" />
                    Код на Python
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Sniper Scope Overlay */}
          {hud.scoped && (
            <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
              <div
                className="w-full h-full"
                style={{
                  background:
                    'radial-gradient(circle at center, transparent 31%, rgba(6, 7, 9, 0.96) 32.5%, rgba(0, 0, 0, 1) 46%)',
                }}
              />
              <div className="absolute inset-x-0 top-1/2 h-[1.5px] bg-black/90" />
              <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-black/90" />
              <div className="absolute w-3 h-3 rounded-full border border-red-500/80" />
              <div className="absolute w-1 h-1 rounded-full bg-red-500" />
            </div>
          )}

          {/* Dynamic CS2 Crosshair */}
          {!hud.scoped && isLocked && (
            <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
              <div className="relative flex items-center justify-center">
                {hud.slot === 3 || hud.slot === 4 || hud.slot === 5 ? (
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
                ) : (
                  <>
                    <span
                      className="absolute w-[2px] h-2 bg-emerald-400 shadow-[0_0_2px_#000]"
                      style={{ transform: `translateY(-${crosshairGap + 4}px)` }}
                    />
                    <span
                      className="absolute w-[2px] h-2 bg-emerald-400 shadow-[0_0_2px_#000]"
                      style={{ transform: `translateY(${crosshairGap + 4}px)` }}
                    />
                    <span
                      className="absolute h-[2px] w-2 bg-emerald-400 shadow-[0_0_2px_#000]"
                      style={{ transform: `translateX(-${crosshairGap + 4}px)` }}
                    />
                    <span
                      className="absolute h-[2px] w-2 bg-emerald-400 shadow-[0_0_2px_#000]"
                      style={{ transform: `translateX(${crosshairGap + 4}px)` }}
                    />
                  </>
                )}

                {hitMarker.active && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className={`w-5 h-[2px] rotate-45 absolute ${hitMarker.headshot ? 'bg-red-500' : 'bg-white'}`} />
                    <div className={`w-5 h-[2px] -rotate-45 absolute ${hitMarker.headshot ? 'bg-red-500' : 'bg-white'}`} />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Top HUD Bar */}
          <header className="pointer-events-none fixed top-0 inset-x-0 z-20 flex items-start justify-between gap-4 p-4 sm:p-5">
            <div className="pointer-events-auto rounded-lg bg-stone-950/80 border border-white/10 px-4 py-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-display text-sm font-bold text-stone-100">{currentMapMeta.name}</span>
                <span aria-hidden="true" className="text-stone-500">·</span>
                <span className={gameMode === 'match' && mpState.room ? 'font-mono text-emerald-400' : 'text-amber-400'}>
                  {gameMode === 'match' && mpState.room
                    ? `Кімната ${mpState.room.code}`
                    : `Тренування · ${getBotDifficultyConfig(botDifficulty).shortLabel} (Ген. ${hud.neuralGen})`}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-300 mt-0.5 tabular-nums">
                <span className={hud.team === 'T' ? 'text-amber-400 font-semibold' : 'text-sky-400 font-semibold'}>
                  Команда {hud.team}
                </span>
                <span aria-hidden="true">·</span>
                <span>{hud.zone}</span>
                <span aria-hidden="true">·</span>
                <span>Фраги: {hud.kills}</span>
                {flyUnlocked && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-semibold ${
                        hud.flyActive ? 'text-sky-300' : 'text-stone-400'
                      }`}
                    >
                      <Feather className="w-3 h-3" />
                      Fly [Num]: {hud.flyActive ? 'УВІМК' : 'ВИМК'}
                    </span>
                  </>
                )}
                {godModeUnlocked && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-semibold ${
                        hud.godMode ? 'text-emerald-400' : 'text-stone-400'
                      }`}
                    >
                      HP [Enter]: {hud.godMode ? '∞' : 'ВИМК'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Center CS2 Match Score & Timer */}
            <div className="rounded-lg bg-stone-950/85 border border-white/15 px-4 py-2 flex items-center gap-4 tabular-nums">
              <div className="text-center">
                <div className="text-[10px] text-amber-400 font-semibold">
                  T {gameMode === 'match' ? `(${hud.tAlive})` : ''}
                </div>
                <div className="font-display text-xl font-bold text-stone-100 leading-none">{hud.tScore}</div>
              </div>

              <div className="text-center px-3 border-x border-white/10">
                <div className="text-[10px] text-stone-400">Раунд {hud.round}</div>
                {hud.bombState === 'planted' ? (
                  <div className="font-mono text-base font-bold text-red-400 flex items-center gap-1.5 mt-0.5">
                    <Bomb className="w-3.5 h-3.5" />
                    <span>{Math.ceil(hud.bombTimer)}с ({hud.plantedSite})</span>
                  </div>
                ) : (
                  <div className="font-mono text-base font-bold text-stone-100 mt-0.5">
                    {formatTime(hud.roundTime)}
                  </div>
                )}
              </div>

              <div className="text-center">
                <div className="text-[10px] text-sky-400 font-semibold">
                  CT ({gameMode === 'match' ? hud.ctAlive : hud.botsAlive})
                </div>
                <div className="font-display text-xl font-bold text-stone-100 leading-none">{hud.ctScore}</div>
              </div>
            </div>

            {/* Right Actions & Killfeed */}
            <div className="pointer-events-auto flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExitToWebsite}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-stone-950/85 hover:bg-stone-900 border border-white/15 text-stone-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  На сайт
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'}
                  className="p-2 rounded-lg bg-stone-950/80 hover:bg-stone-900 border border-white/10 text-stone-200 transition-colors cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={openSkinsModal}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-stone-900 hover:bg-stone-800 border border-white/15 text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5 text-amber-400" />
                  Скіни
                </button>
                <button
                  type="button"
                  onClick={openBuyModal}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-stone-900 hover:bg-stone-800 border border-white/15 text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-emerald-400" />
                  Закупівля (B)
                </button>
                <button
                  type="button"
                  onClick={openCodeModal}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Python (.py)
                </button>
              </div>

              <div className="flex flex-col items-end gap-1.5 mt-1">
                {killFeed.map((k) => (
                  <div
                    key={k.id}
                    className="flex items-center gap-2 px-3 py-1.5 rounded bg-stone-950/85 border border-white/10 text-xs text-stone-100"
                  >
                    {k.killerName && (
                      <span className={k.killerTeam === 'T' ? 'text-amber-400 font-semibold' : 'text-sky-400 font-semibold'}>
                        {k.killerName}
                      </span>
                    )}
                    <span className="font-semibold text-stone-200">{k.weapon}</span>
                    {k.headshot && <Crosshair className="w-3.5 h-3.5 text-red-400" />}
                    <span className="text-stone-300">
                      {k.targetName ? `${k.targetName} (${k.zone})` : `CT (${k.zone})`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </header>

          {/* Center Bomb Plant / Defuse Prompt & Progress */}
          {isLocked &&
            !hud.roundBanner &&
            hud.team === 'T' &&
            hud.nearbySite &&
            hud.bombState !== 'planted' &&
            hud.bombState !== 'exploded' &&
            hud.bombState !== 'defused' && (
              <div className="pointer-events-none fixed bottom-28 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
                <div className="px-4 py-2 rounded-lg bg-stone-950/85 border border-amber-500/40 text-xs font-medium text-amber-300 flex items-center gap-2">
                  <Bomb className="w-4 h-4" />
                  {hud.bombState === 'planting'
                    ? `Закладання C4 на Плент ${hud.nearbySite}...`
                    : `Утримуйте [E] або ЛКМ (слот 4) на Пленті ${hud.nearbySite}`}
                </div>
                {hud.bombState === 'planting' && (
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="px-3.5 py-1 rounded bg-stone-950/95 border border-lime-500/40 font-mono text-base font-bold tracking-[0.25em] text-lime-400">
                      {(hud.plantCode || '').padEnd(7, '_').split('').join(' ')}
                    </div>
                    <div className="w-56 h-2 rounded-full bg-stone-900 overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-amber-500 transition-all duration-75"
                        style={{ width: `${Math.round(hud.plantProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

          {isLocked &&
            !hud.roundBanner &&
            hud.team === 'CT' &&
            hud.bombState === 'planted' &&
            hud.nearPlantedBomb && (
              <div className="pointer-events-none fixed bottom-28 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
                <div className="px-4 py-2 rounded-lg bg-stone-950/85 border border-sky-500/40 text-xs font-medium text-sky-300 flex items-center gap-2">
                  <Bomb className="w-4 h-4" />
                  {hud.defuseProgress > 0
                    ? 'Знешкодження C4...'
                    : 'Утримуйте [E] або ЛКМ (слот 4), щоб знешкодити C4'}
                </div>
                {hud.defuseProgress > 0 && (
                  <div className="w-56 h-2 rounded-full bg-stone-900 overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-sky-400 transition-all duration-75"
                      style={{ width: `${Math.round(hud.defuseProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            )}

          {isLocked && hud.hp <= 0 && !hud.roundBanner && (
            <div className="pointer-events-none fixed top-24 left-1/2 -translate-x-1/2 z-20 rounded-xl bg-stone-950/90 border border-red-500/40 px-5 py-2.5 text-center">
              <div className="font-display text-sm font-bold text-red-400">Ви ліквідовані в цьому раунді</div>
              <div className="text-xs text-stone-300 mt-0.5">Очікуйте завершення раунду</div>
            </div>
          )}

          {hud.roundBanner && (
            <div className="pointer-events-none fixed top-24 left-1/2 -translate-x-1/2 z-20 rounded-xl bg-stone-950/92 border border-white/15 px-6 py-3.5 text-center shadow-2xl">
              <div
                className={`font-display text-lg font-bold ${
                  hud.roundBanner.winner === 'T' ? 'text-amber-400' : 'text-sky-400'
                }`}
              >
                {hud.roundBanner.winner === 'T' ? 'Перемога команди T' : 'Перемога команди CT'}
              </div>
              <div className="text-xs text-stone-300 mt-0.5">{hud.roundBanner.reason}</div>
            </div>
          )}

          {/* Bottom HUD */}
          <div className="pointer-events-none fixed bottom-0 inset-x-0 z-20 flex items-end justify-between gap-4 p-4 sm:p-5">
            <div className="rounded-lg bg-stone-950/80 border border-white/10 px-4 py-2.5 flex items-center gap-4 tabular-nums">
              <div>
                <div className="text-[11px] text-stone-400">HP</div>
                <div
                  className={`font-display text-2xl font-bold leading-none mt-1 ${
                    hud.godMode
                      ? 'text-emerald-400'
                      : hud.hp <= 30
                        ? 'text-red-400'
                        : 'text-stone-100'
                  }`}
                >
                  {hud.godMode ? '∞' : hud.hp}
                </div>
              </div>
              <div className="h-7 w-px bg-white/10" />
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-sky-400" />
                <div>
                  <div className="text-[11px] text-stone-400">Броня</div>
                  <div className="font-display text-lg font-bold text-stone-200 leading-none mt-0.5">
                    {hud.armor}
                  </div>
                </div>
              </div>
              <div className="h-7 w-px bg-white/10" />
              <div>
                <div className="text-[11px] text-stone-400">Баланс</div>
                <div className="font-display text-lg font-bold text-emerald-400 leading-none mt-0.5">
                  ${hud.money}
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex flex-col items-end gap-2">
              <div className="flex items-center gap-2 text-xs text-stone-200 bg-stone-950/80 border border-white/10 rounded-lg px-3 py-1.5">
                <span className={`inline-flex items-center gap-1 ${hud.heCount > 0 ? 'text-red-400' : 'text-stone-500'}`}>
                  <Flame className="w-3.5 h-3.5" />
                  <span className="font-mono">[G]</span> {hud.heCount}
                </span>
                <span aria-hidden="true" className="text-stone-600">·</span>
                <span className={`inline-flex items-center gap-1 ${hud.smokeCount > 0 ? 'text-stone-200' : 'text-stone-500'}`}>
                  <CloudFog className="w-3.5 h-3.5" />
                  <span className="font-mono">[Q]</span> {hud.smokeCount}
                </span>
                <span aria-hidden="true" className="text-stone-600">·</span>
                <span className={`inline-flex items-center gap-1 ${hud.flashCount > 0 ? 'text-amber-300' : 'text-stone-500'}`}>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="font-mono">[F]</span> {hud.flashCount}
                </span>
                <span aria-hidden="true" className="text-stone-600">·</span>
                <span className={`inline-flex items-center gap-1 ${hud.bombState === 'idle' ? 'text-amber-400' : 'text-stone-500'}`}>
                  <Bomb className="w-3.5 h-3.5" />
                  <span className="font-mono">[E]</span> {hud.team === 'CT' ? 'Знешкод.' : 'C4'}
                </span>
              </div>

              <div className="rounded-lg bg-stone-950/85 border border-white/10 p-1.5 flex items-center gap-1.5">
                {([1, 2, 3, 4, 5] as WeaponSlot[]).map((slot) => {
                  const cfg = WEAPON_CONFIGS[slot];
                  const active = hud.slot === slot;
                  const slotLabel =
                    slot === 1
                      ? PRIMARY_WEAPONS[hud.primaryWeapon].shortLabel
                      : slot === 2
                        ? SECONDARY_WEAPONS[hud.secondaryWeapon].shortLabel
                        : slot === 4
                          ? hud.team === 'CT'
                            ? 'Сапер'
                            : 'Бомба C4'
                          : slot === 5
                            ? `Гранати (${totalGrenades})`
                            : cfg.shortLabel;
                  const mutedSlot =
                    (slot === 4 && hud.team === 'T' && !hud.c4Available) ||
                    (slot === 5 && totalGrenades === 0);
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? 'bg-amber-500 text-stone-950 font-semibold'
                          : mutedSlot
                            ? 'text-stone-500 hover:bg-white/5'
                            : 'text-stone-300 hover:bg-white/10'
                      }`}
                    >
                      <span className="font-mono font-bold">{slot}</span>
                      <span>{slotLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-lg bg-stone-950/80 border border-white/10 px-4 py-2 text-right tabular-nums">
                <div className="text-[11px] text-stone-400">
                  {hud.slot === 4
                    ? `${hud.team === 'CT' ? 'Саперний набір · [E] або ЛКМ біля C4' : 'Бомба C4 · [E] або ЛКМ на пленті'}${hud.crouching ? ' · Присід' : ''}`
                    : hud.slot === 5
                      ? `Гранати · ЛКМ кидок · ПКМ / [5] зміна${hud.crouching ? ' · Присід' : ''}`
                      : hud.slot === 1
                        ? `${PRIMARY_WEAPONS[hud.primaryWeapon].name} · ${activeWeaponSkin?.name ?? ''}${hud.crouching ? ' · Присід' : ''}`
                        : hud.slot === 2
                          ? `${SECONDARY_WEAPONS[hud.secondaryWeapon].name} · ${activeWeaponSkin?.name ?? ''}${hud.crouching ? ' · Присід' : ''}`
                          : `${WEAPON_CONFIGS[hud.slot].name} · ${activeWeaponSkin?.name ?? ''}${hud.crouching ? ' · Присід' : ''}`}
                </div>
                <div className="font-display text-xl font-bold text-amber-400 leading-tight mt-0.5">
                  {ammoText}
                </div>
              </div>
            </div>
          </div>

          {/* Tab Scoreboard Overlay */}
          {scoreboardOpen && (
            <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4">
              <div className="w-full max-w-2xl rounded-xl bg-stone-950/95 border border-stone-700 p-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                  <div className="font-display text-base font-bold text-stone-100">
                    Таблиця матчу · {currentMapMeta.name}
                    {gameMode === 'match' && mpState.room ? ` · Кімната ${mpState.room.code}` : ''}
                  </div>
                  <div className="font-display text-sm font-bold text-stone-300 tabular-nums">
                    T {hud.tScore} : {hud.ctScore} CT
                  </div>
                </div>

                {gameMode === 'training' ? (
                  <>
                    <div className="mt-3 grid grid-cols-5 text-xs text-stone-400 pb-2 border-b border-stone-800/80">
                      <span className="col-span-2">Гравець</span>
                      <span className="text-right">Фраги</span>
                      <span className="text-right">Хедшоти</span>
                      <span className="text-right">Шкода</span>
                    </div>
                    <div className="py-2.5 grid grid-cols-5 text-sm font-medium text-amber-400 tabular-nums">
                      <span className="col-span-2">{loadout.nickname} (Команда T)</span>
                      <span className="text-right">{hud.kills}</span>
                      <span className="text-right">{hud.headshots}</span>
                      <span className="text-right">{hud.damageDealt}</span>
                    </div>
                    <div className="pt-2 border-t border-stone-800/80 text-xs text-stone-400 flex justify-between">
                      <span>Команда CT (Боти)</span>
                      <span>Живих у раунді: {hud.botsAlive} / {hud.botsTotal}</span>
                    </div>
                  </>
                ) : (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs font-semibold text-amber-400 pb-1.5 border-b border-stone-800">
                        Команда T ({tPlayers.length})
                      </div>
                      {tPlayers.length === 0 ? (
                        <div className="text-xs text-stone-500 py-2">Немає гравців</div>
                      ) : (
                        tPlayers.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between py-1.5 text-xs border-b border-stone-900 tabular-nums"
                          >
                            <span className={p.alive ? 'text-stone-100 font-medium' : 'text-stone-500 line-through'}>
                              {p.nickname} {p.id === mpState.playerId ? '(Ви)' : ''}
                            </span>
                            <span className="text-stone-300">
                              {p.kills}K · {p.headshots}HS · {p.damageDealt}DMG
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-sky-400 pb-1.5 border-b border-stone-800">
                        Команда CT ({ctPlayers.length})
                      </div>
                      {ctPlayers.length === 0 ? (
                        <div className="text-xs text-stone-500 py-2">Немає гравців</div>
                      ) : (
                        ctPlayers.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between py-1.5 text-xs border-b border-stone-900 tabular-nums"
                          >
                            <span className={p.alive ? 'text-stone-100 font-medium' : 'text-stone-500 line-through'}>
                              {p.nickname} {p.id === mpState.playerId ? '(Ви)' : ''}
                            </span>
                            <span className="text-stone-300">
                              {p.kills}K · {p.headshots}HS · {p.damageDealt}DMG
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Pause / Resume Overlay inside 3D Arena */}
          {!isLocked && !anyModalOpen && !webglError && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4 overflow-y-auto">
              <div className="w-full max-w-2xl rounded-xl bg-stone-950/95 border border-white/15 p-6 shadow-2xl my-auto">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-stone-100">
                      {currentMapMeta.name}
                    </h2>
                    <p className="text-xs text-stone-400 mt-0.5">
                      {gameMode === 'match' && mpState.room
                        ? `Мережевий матч · Кімната ${mpState.room.code}`
                        : 'Тренування з ботами CT'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={openPromoModal}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        flyUnlocked || godModeUnlocked
                          ? 'bg-sky-500/15 border-sky-400/40 text-sky-300 hover:bg-sky-500/25'
                          : 'bg-stone-800 border-white/10 text-stone-100 hover:bg-stone-700'
                      }`}
                    >
                      <Ticket className="w-3.5 h-3.5 text-amber-400" />
                      Промокоди
                    </button>
                    <button
                      type="button"
                      onClick={openSkinsModal}
                      className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-stone-800 hover:bg-stone-700 border border-white/10 text-stone-100 transition-colors cursor-pointer"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/25"
                        style={{
                          background: `linear-gradient(135deg, ${activeCharSkin.swatchPrimary} 55%, ${activeCharSkin.swatchSecondary} 100%)`,
                        }}
                      />
                      Скіни · {loadout.nickname}
                    </button>
                  </div>
                </div>

                {/* Mode / Room Switch inside Pause */}
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSelectMode('training')}
                    className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      gameMode === 'training'
                        ? 'border-amber-400 bg-stone-900'
                        : 'border-stone-800 bg-stone-900/50 hover:border-stone-600'
                    }`}
                  >
                    <Swords className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                      <div className="font-display text-sm font-bold text-stone-100">Тренування</div>
                      <div className="text-[11px] text-stone-400">1 проти 5 ботів CT</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectMode('match')}
                    className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      gameMode === 'match'
                        ? 'border-emerald-400 bg-stone-900'
                        : 'border-stone-800 bg-stone-900/50 hover:border-stone-600'
                    }`}
                  >
                    <Users className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="font-display text-sm font-bold text-stone-100">Матч по коду</div>
                      <div className="text-[11px] text-stone-400">Кімната друзів T / CT</div>
                    </div>
                  </button>
                </div>

                {gameMode === 'training' && (
                  <div className="mt-3 rounded-lg bg-stone-900/80 border border-stone-800 p-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-200">
                        <Cpu className="w-3.5 h-3.5 text-amber-400" />
                        Складність нейромережі ботів
                      </span>
                      <span className="text-[11px] font-mono text-stone-400">
                        Покоління (Ген.): {hud.neuralGen}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {BOT_DIFFICULTIES.map((diff) => {
                        const active = botDifficulty === diff.id;
                        return (
                          <button
                            key={diff.id}
                            type="button"
                            onClick={() => handleBotDifficultyChange(diff.id)}
                            className={`rounded-md border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                              active
                                ? diff.borderActiveClass
                                : 'border-stone-800 bg-stone-950/60 hover:border-stone-600'
                            }`}
                          >
                            <div className={`text-xs font-bold ${active ? diff.accentClass : 'text-stone-200'}`}>
                              {diff.label}
                            </div>
                            <div className="text-[10px] font-mono text-stone-400">{diff.shortLabel}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {gameMode === 'match' && !mpState.room && (
                  <div className="mt-3 rounded-lg bg-stone-900/80 border border-stone-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300">
                    <span>Щоб грати в реальний матч, створіть кімнату або введіть код на сторінці лобі.</span>
                    <button
                      type="button"
                      onClick={handleExitToWebsite}
                      className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-semibold cursor-pointer"
                    >
                      До лобі на сайті
                    </button>
                  </div>
                )}

                {gameMode === 'match' && mpState.room && (
                  <div className="mt-3 rounded-lg bg-stone-900/80 border border-stone-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-stone-400">Код:</span>
                      <span className="font-mono font-bold text-emerald-400">{mpState.room.code}</span>
                      <button
                        type="button"
                        onClick={handleCopyRoomCode}
                        className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        {copiedCode ? 'Скопійовано' : 'Копіювати'}
                      </button>
                    </div>
                    {isHost && (
                      <div className="flex items-center gap-1">
                        {MAPS_META.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => mpClient.setRoomMap(m.id)}
                            className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                              mpState.room?.mapId === m.id
                                ? 'bg-amber-500 text-stone-950 font-semibold'
                                : 'bg-stone-800 text-stone-300'
                            }`}
                          >
                            {m.name.split(' ')[0]}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => mpClient.leaveRoom()}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-stone-800 hover:bg-red-500/20 text-stone-300 cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      Вийти з кімнати
                    </button>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-stone-300 border-t border-b border-white/10 py-3">
                  <div><span className="font-mono text-amber-400">WASD</span> — рух</div>
                  <div><span className="font-mono text-amber-400">1–5</span> — зброя, C4, гранати</div>
                  <div><span className="font-mono text-amber-400">ЛКМ / ПКМ</span> — дія / приціл</div>
                  <div><span className="font-mono text-amber-400">E</span> — закласти / зняти C4</div>
                  <div><span className="font-mono text-amber-400">G / Q / F</span> — HE / Дим / Флеш</div>
                  <div><span className="font-mono text-amber-400">B / C / Tab</span> — закуп / присід</div>
                  {flyUnlocked && (
                    <div className="col-span-2 sm:col-span-3 text-sky-300">
                      <span className="font-mono font-semibold text-sky-300">Num</span> — увімк./вимк. Fly ·{' '}
                      <span className="font-mono">Space / C</span> — вгору / вниз
                    </div>
                  )}
                  {godModeUnlocked && (
                    <div className="col-span-2 sm:col-span-3 text-emerald-300">
                      <span className="font-mono font-semibold text-emerald-300">Enter</span> — увімк./вимк. безкінечне HP
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setLockToken((t) => t + 1)}
                    disabled={gameMode === 'match' && !mpState.room}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Повернутися в бій
                  </button>
                  <button
                    type="button"
                    onClick={openBuyModal}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4 text-emerald-400" />
                    Закупівля (${hud.money})
                  </button>
                  <button
                    type="button"
                    onClick={handleExitToWebsite}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-white/15 bg-stone-900 hover:bg-stone-800 text-stone-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    На головну сайту
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <SkinsModal
        open={skinsModalOpen}
        loadout={loadout}
        onChange={handleLoadoutChange}
        onClose={() => setSkinsModalOpen(false)}
      />

      <BuyMenuModal
        open={buyModalOpen}
        state={{
          money: hud.money,
          armor: hud.armor,
          heCount: hud.heCount,
          smokeCount: hud.smokeCount,
          flashCount: hud.flashCount,
          primaryWeapon: hud.primaryWeapon,
          secondaryWeapon: hud.secondaryWeapon,
        }}
        onBuy={handleBuyItem}
        onClose={() => setBuyModalOpen(false)}
      />

      <PythonCodeModal open={codeModalOpen} onClose={() => setCodeModalOpen(false)} />

      <PromoModal
        open={promoModalOpen}
        flyUnlocked={flyUnlocked}
        godModeUnlocked={godModeUnlocked}
        onRedeem={handleRedeemPromo}
        onClose={() => setPromoModalOpen(false)}
      />
    </>
  );
}
