import * as THREE from 'three';
import { RoomPlayerSnapshot, TeamId } from './multiplayerTypes';
import { getCharacterSkin, getWeaponSkin } from './skins';
import { WeaponSlot } from './weapons';

export interface RemotePlayerEntity {
  id: string;
  nickname: string;
  team: TeamId;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  upperBodyPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  muzzleFlash: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  weaponGroups: Record<WeaponSlot, THREE.Group>;
  weaponPrimaryMats: Record<1 | 2 | 3, THREE.MeshStandardMaterial>;
  torsoMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  legMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  labelSprite: THREE.Sprite;
  labelTexture: THREE.CanvasTexture;
  targetPos: THREE.Vector3;
  targetYaw: number;
  targetPitch: number;
  crouching: boolean;
  crouchBlend: number;
  slot: WeaponSlot;
  alive: boolean;
  muzzleTimer: number;
  flashTimer: number;
  dying: boolean;
  deathTimer: number;
  lastWalkPhase: number;
  charSkinKey: string;
  weaponSkinKey: string;
  labelKey: string;
}

function createNameplateTexture(nickname: string, team: TeamId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(12, 10, 9, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 12, 224, 40, 10);
  ctx.fill();

  ctx.strokeStyle = team === 'T' ? '#f59e0b' : '#38bdf8';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = team === 'T' ? '#fcd34d' : '#7dd3fc';
  ctx.fillText(`[${team}] ${nickname.slice(0, 14)}`, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRemotePlayerEntity(
  scene: THREE.Scene,
  data: RoomPlayerSnapshot,
): RemotePlayerEntity {
  const charSkin = getCharacterSkin(data.characterSkin);

  const group = new THREE.Group();
  group.position.set(data.x, data.y, data.z);
  group.rotation.y = data.yaw;

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const torsoMat = new THREE.MeshStandardMaterial({
    color: charSkin.torsoColor,
    roughness: 0.62,
    metalness: 0.2,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: charSkin.headColor,
    roughness: 0.48,
    metalness: 0.4,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: charSkin.legColor,
    roughness: 0.75,
    metalness: 0.12,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: charSkin.visorColor,
    roughness: 0.15,
    metalness: 0.85,
    emissive: charSkin.visorColor,
    emissiveIntensity: 0.35,
  });

  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.16, 0.72, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
  leftLeg.position.set(0, -0.36, 0);
  leftLeg.castShadow = true;
  leftLeg.userData = { playerId: data.id, isHead: false };
  leftLegPivot.add(leftLeg);
  bodyPivot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.16, 0.72, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
  rightLeg.position.set(0, -0.36, 0);
  rightLeg.castShadow = true;
  rightLeg.userData = { playerId: data.id, isHead: false };
  rightLegPivot.add(rightLeg);
  bodyPivot.add(rightLegPivot);

  const legsHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.44), hitboxMat);
  legsHitbox.position.set(0, 0.37, 0);
  legsHitbox.userData = { playerId: data.id, isHead: false };
  bodyPivot.add(legsHitbox);

  const upperBodyPivot = new THREE.Group();
  upperBodyPivot.position.set(0, 0.74, 0);
  bodyPivot.add(upperBodyPivot);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.34), torsoMat);
  torso.position.set(0, 0.34, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torso.userData = { playerId: data.id, isHead: false };
  upperBodyPivot.add(torso);

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.36), legMat);
  shoulders.position.set(0, 0.62, 0);
  shoulders.userData = { playerId: data.id, isHead: false };
  upperBodyPivot.add(shoulders);

  const torsoHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.74, 0.50), hitboxMat);
  torsoHitbox.position.set(0, 0.34, 0);
  torsoHitbox.userData = { playerId: data.id, isHead: false };
  upperBodyPivot.add(torsoHitbox);

  // Team armband indicator
  const bandMat = new THREE.MeshStandardMaterial({
    color: data.team === 'T' ? 0xf59e0b : 0x38bdf8,
    roughness: 0.4,
    metalness: 0.3,
  });
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.09, 0.38), bandMat);
  band.position.set(0, 0.52, 0);
  upperBodyPivot.add(band);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), headMat);
  head.position.set(0, 0.92, 0);
  head.castShadow = true;
  head.userData = { playerId: data.id, isHead: true };
  upperBodyPivot.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.12), visorMat);
  visor.position.set(0, 0.93, 0.15);
  visor.userData = { playerId: data.id, isHead: true };
  upperBodyPivot.add(visor);

  const headHitbox = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), hitboxMat);
  headHitbox.position.set(0, 0.93, 0);
  headHitbox.userData = { playerId: data.id, isHead: true };
  upperBodyPivot.add(headHitbox);

  // 3rd-person weapon models for slots 1, 2, 3
  const w1Skin = getWeaponSkin(data.weaponSkins[1]);
  const w2Skin = getWeaponSkin(data.weaponSkins[2]);
  const w3Skin = getWeaponSkin(data.weaponSkins[3]);

  const w1Mat = new THREE.MeshStandardMaterial({
    color: w1Skin.primaryColor,
    metalness: w1Skin.metalness * 0.7,
    roughness: w1Skin.roughness,
  });
  const w2Mat = new THREE.MeshStandardMaterial({
    color: w2Skin.primaryColor,
    metalness: w2Skin.metalness * 0.7,
    roughness: w2Skin.roughness,
  });
  const w3Mat = new THREE.MeshStandardMaterial({
    color: w3Skin.primaryColor,
    metalness: w3Skin.metalness * 0.8,
    roughness: w3Skin.roughness,
  });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.35, metalness: 0.85 });

  // Slot 1 Sniper
  const w1Group = new THREE.Group();
  const w1Body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.72), w1Mat);
  w1Body.position.set(0.32, 0.42, 0.25);
  w1Group.add(w1Body);
  const w1Barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.52, 8), barrelMat);
  w1Barrel.rotation.x = Math.PI / 2;
  w1Barrel.position.set(0.32, 0.45, 0.76);
  w1Group.add(w1Barrel);
  const w1Scope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.28, 10), barrelMat);
  w1Scope.rotation.x = Math.PI / 2;
  w1Scope.position.set(0.32, 0.53, 0.24);
  w1Group.add(w1Scope);
  upperBodyPivot.add(w1Group);

  // Slot 2 Pistol
  const w2Group = new THREE.Group();
  const w2Body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.28), w2Mat);
  w2Body.position.set(0.32, 0.43, 0.28);
  w2Group.add(w2Body);
  upperBodyPivot.add(w2Group);

  // Slot 3 Knife
  const w3Group = new THREE.Group();
  const w3Blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.26), w3Mat);
  w3Blade.position.set(0.34, 0.36, 0.24);
  w3Blade.rotation.x = 0.25;
  w3Group.add(w3Blade);
  upperBodyPivot.add(w3Group);

  // Slot 4 Bomb C4
  const w4Group = new THREE.Group();
  const w4Pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.12, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x5c5340, roughness: 0.78, metalness: 0.1 }),
  );
  w4Pack.position.set(0.18, 0.34, 0.32);
  w4Group.add(w4Pack);
  upperBodyPivot.add(w4Group);

  // Slot 5 Grenade
  const w5Group = new THREE.Group();
  const w5Gren = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.4 }),
  );
  w5Gren.position.set(0.32, 0.42, 0.25);
  w5Group.add(w5Gren);
  upperBodyPivot.add(w5Group);

  w1Group.visible = data.slot === 1;
  w2Group.visible = data.slot === 2;
  w3Group.visible = data.slot === 3;
  w4Group.visible = data.slot === 4;
  w5Group.visible = data.slot === 5;

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffcf56 }),
  );
  muzzleFlash.position.set(0.32, 0.45, 1.02);
  muzzleFlash.visible = false;
  upperBodyPivot.add(muzzleFlash);

  const labelTexture = createNameplateTexture(data.nickname, data.team);
  const labelMat = new THREE.SpriteMaterial({
    map: labelTexture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const labelSprite = new THREE.Sprite(labelMat);
  labelSprite.position.set(0, 2.08, 0);
  labelSprite.scale.set(1.45, 0.36, 1);
  group.add(labelSprite);

  scene.add(group);

  return {
    id: data.id,
    nickname: data.nickname,
    team: data.team,
    group,
    bodyPivot,
    upperBodyPivot,
    leftLegPivot,
    rightLegPivot,
    muzzleFlash,
    hitMeshes: [headHitbox, torsoHitbox, legsHitbox],
    weaponGroups: { 1: w1Group, 2: w2Group, 3: w3Group, 4: w4Group, 5: w5Group },
    weaponPrimaryMats: { 1: w1Mat, 2: w2Mat, 3: w3Mat },
    torsoMat,
    headMat,
    legMat,
    visorMat,
    labelSprite,
    labelTexture,
    targetPos: new THREE.Vector3(data.x, data.y, data.z),
    targetYaw: data.yaw,
    targetPitch: data.pitch,
    crouching: data.crouching,
    crouchBlend: 0,
    slot: data.slot,
    alive: data.alive,
    muzzleTimer: 0,
    flashTimer: 0,
    dying: false,
    deathTimer: 0,
    lastWalkPhase: 0,
    charSkinKey: data.characterSkin,
    weaponSkinKey: `${data.weaponSkins[1]}_${data.weaponSkins[2]}_${data.weaponSkins[3]}`,
    labelKey: `${data.team}:${data.nickname}`,
  };
}

export function syncRemotePlayerSnapshot(entity: RemotePlayerEntity, data: RoomPlayerSnapshot) {
  entity.nickname = data.nickname;
  entity.team = data.team;
  entity.targetPos.set(data.x, data.y, data.z);
  entity.targetYaw = data.yaw + Math.PI; // Camera forward is -Z, player model faces +Z
  entity.targetPitch = data.pitch;
  entity.crouching = data.crouching;
  entity.slot = data.slot;

  entity.weaponGroups[1].visible = data.slot === 1;
  entity.weaponGroups[2].visible = data.slot === 2;
  entity.weaponGroups[3].visible = data.slot === 3;
  entity.weaponGroups[4].visible = data.slot === 4;
  entity.weaponGroups[5].visible = data.slot === 5;

  if (entity.alive && !data.alive) {
    entity.alive = false;
    entity.dying = true;
    entity.deathTimer = 0;
  } else if (!entity.alive && data.alive) {
    entity.alive = true;
    entity.dying = false;
    entity.group.visible = true;
    entity.group.position.set(data.x, data.y, data.z);
    entity.bodyPivot.rotation.set(0, 0, 0);
    entity.bodyPivot.position.set(0, 0, 0);
  }

  if (entity.charSkinKey !== data.characterSkin) {
    entity.charSkinKey = data.characterSkin;
    const cs = getCharacterSkin(data.characterSkin);
    entity.torsoMat.color.setHex(cs.torsoColor);
    entity.headMat.color.setHex(cs.headColor);
    entity.legMat.color.setHex(cs.legColor);
    entity.visorMat.color.setHex(cs.visorColor);
    entity.visorMat.emissive.setHex(cs.visorColor);
  }

  const wKey = `${data.weaponSkins[1]}_${data.weaponSkins[2]}_${data.weaponSkins[3]}`;
  if (entity.weaponSkinKey !== wKey) {
    entity.weaponSkinKey = wKey;
    ([1, 2, 3] as const).forEach((slot) => {
      const ws = getWeaponSkin(data.weaponSkins[slot]);
      entity.weaponPrimaryMats[slot].color.setHex(ws.primaryColor);
      entity.weaponPrimaryMats[slot].metalness = ws.metalness * 0.7;
      entity.weaponPrimaryMats[slot].roughness = ws.roughness;
    });
  }

  const nextLabel = `${data.team}:${data.nickname}`;
  if (entity.labelKey !== nextLabel) {
    entity.labelKey = nextLabel;
    const newTex = createNameplateTexture(data.nickname, data.team);
    entity.labelSprite.material.map = newTex;
    entity.labelSprite.material.needsUpdate = true;
    entity.labelTexture.dispose();
    entity.labelTexture = newTex;
  }
}

export function updateRemotePlayersFrame(
  players: Map<string, RemotePlayerEntity>,
  dt: number,
  localTeam: TeamId,
) {
  for (const p of players.values()) {
    if (p.dying) {
      p.deathTimer += dt;
      const t = Math.min(1, p.deathTimer / 0.38);
      const easeOut = 1 - Math.pow(1 - t, 3);
      p.bodyPivot.rotation.x = -easeOut * (Math.PI / 2 - 0.08);
      p.bodyPivot.position.y = -easeOut * 0.16;
      p.muzzleFlash.visible = false;
      if (p.deathTimer >= 1.3) {
        p.dying = false;
        p.group.visible = false;
      }
      continue;
    }

    if (!p.alive) {
      p.group.visible = false;
      continue;
    }

    p.group.visible = true;
    p.labelSprite.visible = p.team === localTeam;

    if (p.flashTimer > 0) {
      p.flashTimer -= dt;
      if (p.flashTimer <= 0) {
        p.torsoMat.emissive.setHex(0x000000);
        p.headMat.emissive.setHex(0x000000);
      }
    }

    if (p.muzzleTimer > 0) {
      p.muzzleTimer -= dt;
      if (p.muzzleTimer <= 0) p.muzzleFlash.visible = false;
    }

    const prevX = p.group.position.x;
    const prevZ = p.group.position.z;
    p.group.position.lerp(p.targetPos, 1 - Math.exp(-16 * dt));

    // Shortest-angle yaw lerp
    let diff = p.targetYaw - p.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.group.rotation.y += diff * (1 - Math.exp(-18 * dt));

    p.crouchBlend = THREE.MathUtils.damp(p.crouchBlend, p.crouching ? 1 : 0, 14, dt);
    p.bodyPivot.scale.y = 1 - p.crouchBlend * 0.25;
    p.upperBodyPivot.rotation.x = THREE.MathUtils.clamp(-p.targetPitch * 0.45, -0.45, 0.45);

    const speedNow = Math.hypot(p.group.position.x - prevX, p.group.position.z - prevZ) / Math.max(dt, 0.001);
    if (speedNow > 0.35) {
      p.lastWalkPhase += dt * Math.min(12, speedNow * 1.8);
      const amp = THREE.MathUtils.clamp(speedNow * 0.08, 0.08, 0.55);
      p.leftLegPivot.rotation.x = Math.sin(p.lastWalkPhase) * amp;
      p.rightLegPivot.rotation.x = -Math.sin(p.lastWalkPhase) * amp;
    } else {
      p.leftLegPivot.rotation.x = THREE.MathUtils.damp(p.leftLegPivot.rotation.x, 0, 12, dt);
      p.rightLegPivot.rotation.x = THREE.MathUtils.damp(p.rightLegPivot.rotation.x, 0, 12, dt);
    }
  }
}

export function disposeRemotePlayerEntity(scene: THREE.Scene, entity: RemotePlayerEntity) {
  scene.remove(entity.group);
  entity.torsoMat.dispose();
  entity.headMat.dispose();
  entity.legMat.dispose();
  entity.visorMat.dispose();
  entity.labelTexture.dispose();
  entity.group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
    }
  });
}
