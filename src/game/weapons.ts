import * as THREE from 'three';
import { CharacterSkinId, getCharacterSkin, getWeaponSkin, WeaponSkinId } from './skins';
import { createExtraWeaponModels, ExtraWeaponModelPack } from './extraWeaponModels';
import { PrimaryWeaponId, SecondaryWeaponId } from './weaponCatalog';

export type WeaponSlot = 1 | 2 | 3 | 4 | 5;
export type GrenadeType = 'he' | 'smoke' | 'flash';

export interface WeaponConfig {
  slot: WeaponSlot;
  name: string;
  shortLabel: string;
  damage: number;
  headMultiplier: number;
  armorPen: number;
  cooldown: number;
  reloadTime: number;
  magSize: number;
  reserveStart: number;
  moveSpeed: number;
  range: number;
  canScope: boolean;
}

export const WEAPON_CONFIGS: Record<WeaponSlot, WeaponConfig> = {
  1: {
    slot: 1,
    name: 'Снайперка AW-9',
    shortLabel: 'Снайперка',
    damage: 115,
    headMultiplier: 2.5,
    armorPen: 0.94,
    cooldown: 1.15,
    reloadTime: 1.45,
    magSize: 5,
    reserveStart: 25,
    moveSpeed: 6.4,
    range: 260,
    canScope: true,
  },
  2: {
    slot: 2,
    name: 'Пістолет P-226',
    shortLabel: 'Пістолет',
    damage: 38,
    headMultiplier: 2.75,
    armorPen: 0.7,
    cooldown: 0.19,
    reloadTime: 0.95,
    magSize: 12,
    reserveStart: 48,
    moveSpeed: 7.7,
    range: 180,
    canScope: false,
  },
  3: {
    slot: 3,
    name: 'Тактичний ніж',
    shortLabel: 'Ніж',
    damage: 55,
    headMultiplier: 1.9,
    armorPen: 0.85,
    cooldown: 0.42,
    reloadTime: 0,
    magSize: 0,
    reserveStart: 0,
    moveSpeed: 9.8,
    range: 3.4,
    canScope: false,
  },
  4: {
    slot: 4,
    name: 'Бомба C4',
    shortLabel: 'Бомба C4',
    damage: 0,
    headMultiplier: 1,
    armorPen: 1,
    cooldown: 0.3,
    reloadTime: 0,
    magSize: 0,
    reserveStart: 0,
    moveSpeed: 9.3,
    range: 2.0,
    canScope: false,
  },
  5: {
    slot: 5,
    name: 'Гранати',
    shortLabel: 'Гранати',
    damage: 95,
    headMultiplier: 1,
    armorPen: 0.72,
    cooldown: 0.65,
    reloadTime: 0,
    magSize: 0,
    reserveStart: 0,
    moveSpeed: 9.4,
    range: 30,
    canScope: false,
  },
};

export interface SkinnableWeaponMaterials {
  primary: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
}

export interface TacticalArmRig {
  group: THREE.Group;
  forearm: THREE.Mesh;
  handGroup: THREE.Group;
  fingers: THREE.Mesh;
  thumb: THREE.Mesh;
}

export interface WeaponViewmodels {
  root: THREE.Group;
  models: Record<WeaponSlot, THREE.Group>;
  muzzleFlashes: Record<1 | 2, THREE.Mesh>;
  arms: {
    container: THREE.Group;
    left: TacticalArmRig;
    right: TacticalArmRig;
    mats: {
      sleeve: THREE.MeshStandardMaterial;
      cuff: THREE.MeshStandardMaterial;
      glove: THREE.MeshStandardMaterial;
      accent: THREE.MeshStandardMaterial;
      skin: THREE.MeshStandardMaterial;
    };
  };
  parts: {
    sniperBolt: THREE.Group;
    sniperMag: THREE.Mesh;
    pistolSlide: THREE.Group;
    pistolMag: THREE.Group;
    knifeBladeGroup: THREE.Group;
    c4Pack: THREE.Group;
    c4LedMat: THREE.MeshBasicMaterial;
    c4ScreenMat: THREE.MeshBasicMaterial;
    updateC4Display: (enteredDigits: string, armed?: boolean) => void;
    defuseKit: THREE.Group;
    grenadeRig: THREE.Group;
    grenadeVariants: Record<GrenadeType, THREE.Group>;
    grenadePinRing: THREE.Mesh;
  };
  skinMats: Record<1 | 2 | 3, SkinnableWeaponMaterials>;
  variantModels: {
    primary: Record<PrimaryWeaponId, THREE.Group>;
    secondary: Record<SecondaryWeaponId, THREE.Group>;
  };
  variantFlashes: {
    primary: Record<PrimaryWeaponId, THREE.Mesh>;
    secondary: Record<SecondaryWeaponId, THREE.Mesh>;
  };
}

export function setWeaponVariantVisibility(
  viewmodels: WeaponViewmodels,
  primaryId: PrimaryWeaponId,
  secondaryId: SecondaryWeaponId,
) {
  (Object.keys(viewmodels.variantModels.primary) as PrimaryWeaponId[]).forEach((id) => {
    viewmodels.variantModels.primary[id].visible = id === primaryId;
  });
  (Object.keys(viewmodels.variantModels.secondary) as SecondaryWeaponId[]).forEach((id) => {
    viewmodels.variantModels.secondary[id].visible = id === secondaryId;
  });
}

export function applyWeaponSkins(
  viewmodels: WeaponViewmodels,
  weaponSkins: { 1: WeaponSkinId; 2: WeaponSkinId; 3: WeaponSkinId },
) {
  ([1, 2, 3] as const).forEach((slot) => {
    const skin = getWeaponSkin(weaponSkins[slot]);
    const mats = viewmodels.skinMats[slot];
    mats.primary.color.setHex(skin.primaryColor);
    mats.primary.metalness = skin.metalness * 0.7;
    mats.primary.roughness = skin.roughness;

    mats.secondary.color.setHex(skin.secondaryColor);
    mats.secondary.metalness = Math.max(0.25, skin.metalness);
    mats.secondary.roughness = Math.max(0.18, skin.roughness * 0.85);

    mats.accent.color.setHex(skin.accentColor);
  });
}

export function applyCharacterSkinToHands(
  viewmodels: WeaponViewmodels,
  charSkinId: CharacterSkinId,
) {
  const cs = getCharacterSkin(charSkinId);
  viewmodels.arms.mats.sleeve.color.setHex(cs.torsoColor);
  viewmodels.arms.mats.cuff.color.setHex(cs.legColor);
  viewmodels.arms.mats.glove.color.setHex(cs.headColor);
  viewmodels.arms.mats.accent.color.setHex(cs.visorColor);
}

function createTacticalArmRig(
  side: 'left' | 'right',
  sleeveMat: THREE.MeshStandardMaterial,
  cuffMat: THREE.MeshStandardMaterial,
  gloveMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial,
): TacticalArmRig {
  const group = new THREE.Group();
  const sign = side === 'left' ? -1 : 1;

  // Tactical sleeve forearm extending back toward camera shoulder (+Z)
  const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.082, 0.36), sleeveMat);
  forearm.position.set(sign * 0.015, -0.015, 0.21);
  group.add(forearm);

  // Wrist strap / cuff
  const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.086, 0.045), cuffMat);
  cuff.position.set(sign * 0.008, -0.012, 0.055);
  group.add(cuff);

  // Tactical watch on left wrist
  if (side === 'left') {
    const watch = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.036, 0.034), accentMat);
    watch.position.set(-0.042, 0.016, 0.062);
    group.add(watch);
  }

  // Hand & Glove Assembly
  const handGroup = new THREE.Group();

  // Palm / Back of glove
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.066, 0.092), gloveMat);
  palm.position.set(0, 0, -0.022);
  handGroup.add(palm);

  // Armored knuckle guard
  const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.022, 0.034), accentMat);
  knuckle.position.set(0, 0.028, -0.052);
  handGroup.add(knuckle);

  // Curled fingers (fingerless glove tips subtle detail)
  const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.046, 0.046), skinMat);
  fingers.position.set(0, -0.018, -0.072);
  fingers.rotation.x = 0.45;
  handGroup.add(fingers);

  // Sculpted thumb
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.056), gloveMat);
  thumb.position.set(-sign * 0.038, 0.012, -0.045);
  thumb.rotation.y = sign * 0.35;
  handGroup.add(thumb);

  group.add(handGroup);

  return { group, forearm, handGroup, fingers, thumb };
}

function createC4DisplayController(): {
  texture: THREE.CanvasTexture;
  update: (enteredDigits: string, armed?: boolean) => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let lastStateKey = '';

  const update = (enteredDigits: string, armed = false) => {
    const clean = enteredDigits.slice(0, 7);
    const key = `${clean}|${armed ? '1' : '0'}`;
    if (key === lastStateKey) return;
    lastStateKey = key;

    ctx.fillStyle = armed ? '#240b0b' : '#0b1e13';
    ctx.fillRect(0, 0, 160, 72);
    ctx.strokeStyle = armed ? '#ef4444' : '#4d7c0f';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 156, 68);

    const slots = clean.padEnd(7, '_').split('');
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const startX = 20;
    const stepX = 20;
    for (let i = 0; i < 7; i++) {
      const ch = slots[i];
      ctx.fillStyle = ch === '_' ? '#365314' : armed ? '#fca5a5' : '#a3e635';
      ctx.fillText(ch, startX + i * stepX, 38);
    }

    texture.needsUpdate = true;
  };

  update('', false);
  return { texture, update };
}

export function createWeaponViewmodels(isSoftwareGl: boolean): WeaponViewmodels {
  const root = new THREE.Group();
  root.position.set(0.28, -0.24, -0.48);

  const darkPolymer = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.78,
    metalness: 0.05,
  });

  // Per-weapon skinnable material sets
  const sniperPrimary = new THREE.MeshStandardMaterial({ color: 0x354639, roughness: 0.45, metalness: 0.35 });
  const sniperSecondary = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.28, metalness: 0.82 });
  const sniperAccent = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.5 });

  const pistolPrimary = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.35, metalness: 0.75 });
  const pistolSecondary = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.6, metalness: 0.25 });
  const pistolAccent = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.5 });

  const knifePrimary = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.22, metalness: 0.94 });
  const knifeSecondary = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.32, metalness: 0.8 });
  const knifeAccent = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.5 });

  const scopeGlass = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.06,
    metalness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.75,
    transparent: true,
    opacity: isSoftwareGl ? 0.5 : 0.9,
    ior: 1.52,
    clearcoat: 1.0,
  });
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  // =========================================================
  // FIRST-PERSON TACTICAL ARMS & GLOVED HANDS
  // =========================================================
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x8f6b47, roughness: 0.82, metalness: 0.06 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x4b4339, roughness: 0.76, metalness: 0.12 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x262629, roughness: 0.62, metalness: 0.2 });
  const gloveAccentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.4 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc89b7b, roughness: 0.68, metalness: 0.02 });

  const armsContainer = new THREE.Group();
  const leftArm = createTacticalArmRig('left', sleeveMat, cuffMat, gloveMat, gloveAccentMat, skinMat);
  const rightArm = createTacticalArmRig('right', sleeveMat, cuffMat, gloveMat, gloveAccentMat, skinMat);
  armsContainer.add(leftArm.group);
  armsContainer.add(rightArm.group);

  // =========================================================
  // SLOT 1: SNIPER RIFLE (AW-9 Precision, 9+ animated parts)
  // =========================================================
  const sniper = new THREE.Group();

  const sChassis = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.085, 0.58), sniperPrimary);
  sChassis.position.set(0, -0.01, -0.02);
  sniper.add(sChassis);

  const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.25), sniperPrimary);
  sStock.position.set(0, -0.03, 0.34);
  sniper.add(sStock);

  const sCheek = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.032, 0.15), sniperAccent);
  sCheek.position.set(0, 0.042, 0.33);
  sniper.add(sCheek);

  const sReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.26), sniperSecondary);
  sReceiver.position.set(0, 0.045, 0.01);
  sniper.add(sReceiver);

  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.56, 12), sniperSecondary);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.048, -0.39);
  sniper.add(sBarrel);

  const sMuzzle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.038, 0.075), sniperAccent);
  sMuzzle.position.set(0, 0.048, -0.68);
  sniper.add(sMuzzle);

  const sniperMag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.095, 0.11), darkPolymer);
  sniperMag.position.set(0, -0.085, -0.03);
  sniperMag.rotation.x = -0.1;
  sniper.add(sniperMag);

  const sniperBolt = new THREE.Group();
  sniperBolt.position.set(0, 0.05, 0.07);
  const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 8), sniperAccent);
  boltStem.rotation.z = Math.PI / 2.6;
  boltStem.position.set(-0.042, 0, 0);
  sniperBolt.add(boltStem);
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 10), sniperSecondary);
  boltKnob.position.set(-0.068, -0.012, 0);
  sniperBolt.add(boltKnob);
  sniper.add(sniperBolt);

  const sScopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 14), sniperSecondary);
  sScopeTube.rotation.x = Math.PI / 2;
  sScopeTube.position.set(0, 0.105, -0.02);
  sniper.add(sScopeTube);

  const sScopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.023, 0.07, 14), sniperPrimary);
  sScopeBell.rotation.x = Math.PI / 2;
  sScopeBell.position.set(0, 0.105, -0.17);
  sniper.add(sScopeBell);

  const sLens = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), scopeGlass);
  sLens.position.set(0, 0.105, 0.112);
  sniper.add(sLens);

  const sniperFlash = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), flashMat);
  sniperFlash.rotation.x = -Math.PI / 2;
  sniperFlash.position.set(0, 0.048, -0.82);
  sniperFlash.visible = false;
  sniper.add(sniperFlash);

  // =========================================================
  // SLOT 2: TACTICAL PISTOL (P-226, animatable slide + mag)
  // =========================================================
  const pistol = new THREE.Group();
  pistol.visible = false;

  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.032, 0.22), pistolSecondary);
  pFrame.position.set(0, 0.005, -0.02);
  pistol.add(pFrame);

  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.115, 0.062), pistolSecondary);
  pGrip.position.set(0, -0.06, 0.065);
  pGrip.rotation.x = -0.24;
  pistol.add(pGrip);

  const pGuard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.034, 0.055), darkPolymer);
  pGuard.position.set(0, -0.024, 0.008);
  pistol.add(pGuard);

  const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 10), pistolAccent);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.038, -0.09);
  pistol.add(pBarrel);

  const pistolSlide = new THREE.Group();
  const pSlideBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.044, 0.24), pistolPrimary);
  pSlideBody.position.set(0, 0.038, -0.015);
  pistolSlide.add(pSlideBody);
  const pRearSight = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.014), pistolAccent);
  pRearSight.position.set(0, 0.064, 0.09);
  pistolSlide.add(pRearSight);
  const pFrontSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.012), pistolAccent);
  pFrontSight.position.set(0, 0.064, -0.12);
  pistolSlide.add(pFrontSight);
  pistol.add(pistolSlide);

  const pistolMag = new THREE.Group();
  const pMagBody = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.10, 0.048), pistolSecondary);
  pMagBody.position.set(0, -0.07, 0.068);
  pMagBody.rotation.x = -0.24;
  pistolMag.add(pMagBody);
  const pMagBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.066), pistolAccent);
  pMagBase.position.set(0, -0.12, 0.08);
  pMagBase.rotation.x = -0.24;
  pistolMag.add(pMagBase);
  pistol.add(pistolMag);

  const pistolFlash = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 8), flashMat);
  pistolFlash.rotation.x = -Math.PI / 2;
  pistolFlash.position.set(0, 0.038, -0.22);
  pistolFlash.visible = false;
  pistol.add(pistolFlash);

  // =========================================================
  // SLOT 3: TACTICAL COMBAT KNIFE
  // =========================================================
  const knife = new THREE.Group();
  knife.visible = false;

  const knifeBladeGroup = new THREE.Group();
  knifeBladeGroup.position.set(-0.04, -0.02, 0.04);
  knifeBladeGroup.rotation.set(0.28, 0.35, -0.18);

  const kGrip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.034, 0.13), knifeSecondary);
  kGrip.position.set(0, 0, 0.06);
  knifeBladeGroup.add(kGrip);

  const kRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 16), knifeAccent);
  kRing.rotation.y = Math.PI / 2;
  kRing.position.set(0, 0, 0.135);
  knifeBladeGroup.add(kRing);

  const kGuard = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.014), knifeAccent);
  kGuard.position.set(0, 0.005, -0.008);
  knifeBladeGroup.add(kGuard);

  const kBlade = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.036, 0.18), knifePrimary);
  kBlade.position.set(0, 0.008, -0.105);
  knifeBladeGroup.add(kBlade);

  const kTip = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.065, 4), knifePrimary);
  kTip.rotation.x = -Math.PI / 2;
  kTip.scale.set(0.22, 1, 1);
  kTip.position.set(0, 0.008, -0.22);
  knifeBladeGroup.add(kTip);

  knife.add(knifeBladeGroup);

  // =========================================================
  // SLOT 4: C4 EXPLOSIVE PACK (T) & DEFUSE KIT (CT)
  // =========================================================
  const bombSlot = new THREE.Group();
  bombSlot.visible = false;

  const c4Pack = new THREE.Group();
  c4Pack.position.set(-0.15, -0.01, 0.0);
  c4Pack.rotation.set(0.62, 0.12, -0.06);

  const c4SatchelMat = new THREE.MeshStandardMaterial({ color: 0x5c5340, roughness: 0.78, metalness: 0.08 });
  const c4PlasticMat = new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.65, metalness: 0.15 });
  const c4WireRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.1 });
  const c4WireBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5, metalness: 0.1 });
  const c4KeyMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.4, metalness: 0.5 });

  // Explosive blocks + strap
  const c4BrickL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.18), c4SatchelMat);
  c4BrickL.position.set(-0.058, -0.01, 0);
  c4Pack.add(c4BrickL);

  const c4BrickR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.18), c4SatchelMat);
  c4BrickR.position.set(0.058, -0.01, 0);
  c4Pack.add(c4BrickR);

  const c4Strap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.062, 0.038), darkPolymer);
  c4Strap.position.set(0, -0.01, 0);
  c4Pack.add(c4Strap);

  // Logic board housing + LCD screen
  const c4Board = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.13), c4PlasticMat);
  c4Board.position.set(0, 0.028, 0.01);
  c4Pack.add(c4Board);

  const c4Display = createC4DisplayController();
  const c4ScreenMat = new THREE.MeshBasicMaterial({ map: c4Display.texture });
  const c4Screen = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.044), c4ScreenMat);
  c4Screen.rotation.x = -Math.PI / 2;
  c4Screen.position.set(-0.01, 0.042, -0.025);
  c4Pack.add(c4Screen);

  // 3x4 Keypad buttons
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.008, 0.014), c4KeyMat);
      btn.position.set(-0.045 + col * 0.024, 0.043, 0.015 + row * 0.02);
      c4Pack.add(btn);
    }
  }

  // Status LED
  const c4LedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const c4Led = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), c4LedMat);
  c4Led.position.set(0.06, 0.044, -0.03);
  c4Pack.add(c4Led);

  // Wires
  const wireA = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 6), c4WireRed);
  wireA.rotation.z = Math.PI / 2;
  wireA.position.set(0.04, 0.03, -0.068);
  c4Pack.add(wireA);

  const wireB = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.1, 6), c4WireBlue);
  wireB.rotation.z = Math.PI / 2;
  wireB.position.set(-0.04, 0.03, -0.068);
  c4Pack.add(wireB);

  bombSlot.add(c4Pack);

  // CT Defuse Kit (Multitool / Pliers + Signal Scanner)
  const defuseKit = new THREE.Group();
  defuseKit.position.set(-0.14, -0.02, 0.02);
  defuseKit.rotation.set(0.35, 0.2, 0.1);
  defuseKit.visible = false;

  const dkBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.15), pistolSecondary);
  defuseKit.add(dkBody);
  const dkDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(0.065, 0.045),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  dkDisplay.rotation.x = -Math.PI / 2;
  dkDisplay.position.set(0, 0.019, -0.02);
  defuseKit.add(dkDisplay);
  const dkJawL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.075), knifePrimary);
  dkJawL.position.set(-0.014, 0.005, -0.105);
  dkJawL.rotation.y = -0.15;
  defuseKit.add(dkJawL);
  const dkJawR = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.075), knifePrimary);
  dkJawR.position.set(0.014, 0.005, -0.105);
  dkJawR.rotation.y = 0.15;
  defuseKit.add(dkJawR);

  bombSlot.add(defuseKit);

  // =========================================================
  // SLOT 5: TACTICAL GRENADES (HE / SMOKE / FLASH)
  // =========================================================
  const grenadeSlot = new THREE.Group();
  grenadeSlot.visible = false;

  const grenadeRig = new THREE.Group();
  grenadeRig.position.set(-0.09, -0.02, 0.02);
  grenadeRig.rotation.set(0.18, -0.25, 0.08);

  // Pin & Spoon shared collar
  const gCapMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.35, metalness: 0.78 });
  const gCap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.032, 12), gCapMat);
  gCap.position.set(0, 0.068, 0);
  grenadeRig.add(gCap);

  const gSpoon = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.082, 0.018), gCapMat);
  gSpoon.position.set(0.026, 0.032, 0);
  gSpoon.rotation.z = -0.18;
  grenadeRig.add(gSpoon);

  const grenadePinRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.016, 0.003, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.2, metalness: 0.95 }),
  );
  grenadePinRing.position.set(-0.022, 0.068, 0.01);
  grenadeRig.add(grenadePinRing);

  // Variant 1: HE Grenade
  const heVariant = new THREE.Group();
  const heBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x3f4d3b, roughness: 0.65, metalness: 0.2 }),
  );
  heBody.scale.set(1, 1.24, 1);
  heVariant.add(heBody);
  const heBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.049, 0.049, 0.018, 14),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.2 }),
  );
  heBand.position.y = 0.015;
  heVariant.add(heBand);
  grenadeRig.add(heVariant);

  // Variant 2: Smoke Grenade
  const smokeVariant = new THREE.Group();
  smokeVariant.visible = false;
  const smBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.125, 16),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.45 }),
  );
  smokeVariant.add(smBody);
  const smBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0395, 0.0395, 0.024, 16),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, metalness: 0.3 }),
  );
  smBand.position.y = 0.022;
  smokeVariant.add(smBand);
  grenadeRig.add(smokeVariant);

  // Variant 3: Flashbang
  const flashVariant = new THREE.Group();
  flashVariant.visible = false;
  const flBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.28, metalness: 0.85 }),
  );
  flashVariant.add(flBody);
  const flBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0355, 0.0355, 0.026, 16),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 }),
  );
  flBand.position.y = 0.015;
  flashVariant.add(flBand);
  grenadeRig.add(flashVariant);

  grenadeSlot.add(grenadeRig);

  const primarySlotGroup = new THREE.Group();
  primarySlotGroup.add(sniper);
  const secondarySlotGroup = new THREE.Group();
  secondarySlotGroup.visible = false;
  pistol.visible = true;
  secondarySlotGroup.add(pistol);

  const extraModels: ExtraWeaponModelPack = createExtraWeaponModels(
    sniperPrimary,
    sniperSecondary,
    sniperAccent,
    pistolPrimary,
    pistolSecondary,
    pistolAccent,
    flashMat,
  );
  (Object.values(extraModels.primaryModels) as THREE.Group[]).forEach((m) => primarySlotGroup.add(m));
  (Object.values(extraModels.secondaryModels) as THREE.Group[]).forEach((m) => secondarySlotGroup.add(m));

  root.add(armsContainer);
  root.add(primarySlotGroup);
  root.add(secondarySlotGroup);
  root.add(knife);
  root.add(bombSlot);
  root.add(grenadeSlot);

  return {
    root,
    models: {
      1: primarySlotGroup,
      2: secondarySlotGroup,
      3: knife,
      4: bombSlot,
      5: grenadeSlot,
    },
    muzzleFlashes: { 1: sniperFlash, 2: pistolFlash },
    variantModels: {
      primary: {
        aw9: sniper,
        ...extraModels.primaryModels,
      },
      secondary: {
        p226: pistol,
        ...extraModels.secondaryModels,
      },
    },
    variantFlashes: {
      primary: {
        aw9: sniperFlash,
        ...extraModels.primaryFlashes,
      },
      secondary: {
        p226: pistolFlash,
        ...extraModels.secondaryFlashes,
      },
    },
    arms: {
      container: armsContainer,
      left: leftArm,
      right: rightArm,
      mats: {
        sleeve: sleeveMat,
        cuff: cuffMat,
        glove: gloveMat,
        accent: gloveAccentMat,
        skin: skinMat,
      },
    },
    parts: {
      sniperBolt,
      sniperMag,
      pistolSlide,
      pistolMag,
      knifeBladeGroup,
      c4Pack,
      c4LedMat,
      c4ScreenMat,
      updateC4Display: c4Display.update,
      defuseKit,
      grenadeRig,
      grenadeVariants: {
        he: heVariant,
        smoke: smokeVariant,
        flash: flashVariant,
      },
      grenadePinRing,
    },
    skinMats: {
      1: { primary: sniperPrimary, secondary: sniperSecondary, accent: sniperAccent },
      2: { primary: pistolPrimary, secondary: pistolSecondary, accent: pistolAccent },
      3: { primary: knifePrimary, secondary: knifeSecondary, accent: knifeAccent },
    },
  };
}
