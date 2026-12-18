import { WeaponSlot } from './weapons';

export type PrimaryWeaponId = 'aw9' | 'ak47' | 'm4a1s' | 'mp9' | 'xm1014' | 'm249';
export type SecondaryWeaponId = 'p226' | 'deagle';
export type PurchasableWeaponId = PrimaryWeaponId | SecondaryWeaponId;

export type WeaponSoundId =
  | 'sniper'
  | 'rifle'
  | 'silenced'
  | 'smg'
  | 'shotgun'
  | 'lmg'
  | 'pistol'
  | 'deagle';

export interface WeaponVariantSpec {
  id: PurchasableWeaponId;
  slot: 1 | 2;
  name: string;
  shortLabel: string;
  category: 'rifle' | 'smg' | 'shotgun' | 'lmg' | 'sniper' | 'pistol';
  categoryLabel: string;
  price: number;
  desc: string;
  damage: number;
  pellets: number;
  headMultiplier: number;
  armorPen: number;
  cooldown: number;
  reloadTime: number;
  magSize: number;
  reserveStart: number;
  moveSpeed: number;
  range: number;
  canScope: boolean;
  autoFire: boolean;
  baseSpread: number;
  recoilPitch: number;
  recoilYaw: number;
  recoilZ: number;
  recoilRotX: number;
  tracerColor: number;
  tracerLife: number;
  sound: WeaponSoundId;
  flashScale: number;
}

export const PRIMARY_WEAPONS: Record<PrimaryWeaponId, WeaponVariantSpec> = {
  aw9: {
    id: 'aw9',
    slot: 1,
    name: 'Снайперка AW-9',
    shortLabel: 'AW-9',
    category: 'sniper',
    categoryLabel: 'Снайперська',
    price: 0,
    desc: 'Оптичний приціл (ПКМ) · Максимальна точність і шкода',
    damage: 115,
    pellets: 1,
    headMultiplier: 2.5,
    armorPen: 0.94,
    cooldown: 1.15,
    reloadTime: 1.45,
    magSize: 5,
    reserveStart: 25,
    moveSpeed: 6.4,
    range: 260,
    canScope: true,
    autoFire: false,
    baseSpread: 0.011,
    recoilPitch: 0.052,
    recoilYaw: 0.012,
    recoilZ: 0.16,
    recoilRotX: 0.28,
    tracerColor: 0xffe49e,
    tracerLife: 0.16,
    sound: 'sniper',
    flashScale: 1.1,
  },
  ak47: {
    id: 'ak47',
    slot: 1,
    name: 'Автомат AK-47',
    shortLabel: 'AK-47',
    category: 'rifle',
    categoryLabel: 'Штурмова',
    price: 2700,
    desc: 'Автоматичний вогонь · Потужний хедшот · 30/90 набоїв',
    damage: 36,
    pellets: 1,
    headMultiplier: 3.0,
    armorPen: 0.78,
    cooldown: 0.1,
    reloadTime: 1.55,
    magSize: 30,
    reserveStart: 90,
    moveSpeed: 7.1,
    range: 190,
    canScope: false,
    autoFire: true,
    baseSpread: 0.0085,
    recoilPitch: 0.018,
    recoilYaw: 0.014,
    recoilZ: 0.065,
    recoilRotX: 0.11,
    tracerColor: 0xffd166,
    tracerLife: 0.09,
    sound: 'rifle',
    flashScale: 0.95,
  },
  m4a1s: {
    id: 'm4a1s',
    slot: 1,
    name: 'Автомат M4A1-S',
    shortLabel: 'M4A1-S',
    category: 'rifle',
    categoryLabel: 'Штурмова',
    price: 2900,
    desc: 'З глушником · Низька віддача · Висока купність · 25/75',
    damage: 33,
    pellets: 1,
    headMultiplier: 2.8,
    armorPen: 0.74,
    cooldown: 0.095,
    reloadTime: 1.35,
    magSize: 25,
    reserveStart: 75,
    moveSpeed: 7.35,
    range: 190,
    canScope: false,
    autoFire: true,
    baseSpread: 0.0045,
    recoilPitch: 0.011,
    recoilYaw: 0.007,
    recoilZ: 0.048,
    recoilRotX: 0.075,
    tracerColor: 0xe2e8f0,
    tracerLife: 0.06,
    sound: 'silenced',
    flashScale: 0.42,
  },
  mp9: {
    id: 'mp9',
    slot: 1,
    name: 'ПП MP9',
    shortLabel: 'MP9',
    category: 'smg',
    categoryLabel: 'Пістолет-кулемет',
    price: 1250,
    desc: 'Шалена скорострільність і мобільність · 30/120 набоїв',
    damage: 25,
    pellets: 1,
    headMultiplier: 2.3,
    armorPen: 0.62,
    cooldown: 0.068,
    reloadTime: 1.15,
    magSize: 30,
    reserveStart: 120,
    moveSpeed: 8.6,
    range: 125,
    canScope: false,
    autoFire: true,
    baseSpread: 0.016,
    recoilPitch: 0.01,
    recoilYaw: 0.011,
    recoilZ: 0.042,
    recoilRotX: 0.065,
    tracerColor: 0xfde68a,
    tracerLife: 0.07,
    sound: 'smg',
    flashScale: 0.7,
  },
  xm1014: {
    id: 'xm1014',
    slot: 1,
    name: 'Дробовик XM1014',
    shortLabel: 'XM1014',
    category: 'shotgun',
    categoryLabel: 'Дробовик',
    price: 2000,
    desc: '6 дробин за постріл · Нищівний на ближній дистанції · 7/28',
    damage: 22,
    pellets: 6,
    headMultiplier: 1.85,
    armorPen: 0.72,
    cooldown: 0.34,
    reloadTime: 1.65,
    magSize: 7,
    reserveStart: 28,
    moveSpeed: 7.4,
    range: 52,
    canScope: false,
    autoFire: false,
    baseSpread: 0.058,
    recoilPitch: 0.036,
    recoilYaw: 0.018,
    recoilZ: 0.13,
    recoilRotX: 0.22,
    tracerColor: 0xfdba74,
    tracerLife: 0.1,
    sound: 'shotgun',
    flashScale: 1.35,
  },
  m249: {
    id: 'm249',
    slot: 1,
    name: 'Кулемет M249',
    shortLabel: 'M249',
    category: 'lmg',
    categoryLabel: 'Кулемет',
    price: 5200,
    desc: 'Стрічка на 100 набоїв · Безперервний автовогонь · 100/200',
    damage: 34,
    pellets: 1,
    headMultiplier: 2.5,
    armorPen: 0.8,
    cooldown: 0.088,
    reloadTime: 2.2,
    magSize: 100,
    reserveStart: 200,
    moveSpeed: 5.9,
    range: 170,
    canScope: false,
    autoFire: true,
    baseSpread: 0.019,
    recoilPitch: 0.015,
    recoilYaw: 0.016,
    recoilZ: 0.06,
    recoilRotX: 0.095,
    tracerColor: 0xffb703,
    tracerLife: 0.085,
    sound: 'lmg',
    flashScale: 1.15,
  },
};

export const SECONDARY_WEAPONS: Record<SecondaryWeaponId, WeaponVariantSpec> = {
  p226: {
    id: 'p226',
    slot: 2,
    name: 'Пістолет P-226',
    shortLabel: 'P-226',
    category: 'pistol',
    categoryLabel: 'Пістолет',
    price: 0,
    desc: 'Надійна штатна зброя · 12/48 набоїв',
    damage: 38,
    pellets: 1,
    headMultiplier: 2.75,
    armorPen: 0.7,
    cooldown: 0.19,
    reloadTime: 0.95,
    magSize: 12,
    reserveStart: 48,
    moveSpeed: 7.7,
    range: 180,
    canScope: false,
    autoFire: false,
    baseSpread: 0.0014,
    recoilPitch: 0.019,
    recoilYaw: 0.008,
    recoilZ: 0.07,
    recoilRotX: 0.16,
    tracerColor: 0xffd166,
    tracerLife: 0.08,
    sound: 'pistol',
    flashScale: 0.8,
  },
  deagle: {
    id: 'deagle',
    slot: 2,
    name: 'Desert Eagle',
    shortLabel: 'Deagle',
    category: 'pistol',
    categoryLabel: 'Важкий пістолет',
    price: 700,
    desc: 'Потужний постріл (68 од.) · Ваншот у голову · 7/35',
    damage: 68,
    pellets: 1,
    headMultiplier: 2.9,
    armorPen: 0.92,
    cooldown: 0.36,
    reloadTime: 1.25,
    magSize: 7,
    reserveStart: 35,
    moveSpeed: 7.55,
    range: 195,
    canScope: false,
    autoFire: false,
    baseSpread: 0.0032,
    recoilPitch: 0.044,
    recoilYaw: 0.016,
    recoilZ: 0.115,
    recoilRotX: 0.24,
    tracerColor: 0xfef08a,
    tracerLife: 0.12,
    sound: 'deagle',
    flashScale: 1.15,
  },
};

export const PRIMARY_WEAPON_LIST: WeaponVariantSpec[] = [
  PRIMARY_WEAPONS.ak47,
  PRIMARY_WEAPONS.m4a1s,
  PRIMARY_WEAPONS.mp9,
  PRIMARY_WEAPONS.xm1014,
  PRIMARY_WEAPONS.m249,
  PRIMARY_WEAPONS.aw9,
];

export const SECONDARY_WEAPON_LIST: WeaponVariantSpec[] = [
  SECONDARY_WEAPONS.deagle,
  SECONDARY_WEAPONS.p226,
];

export function getWeaponVariant(
  slot: WeaponSlot,
  primaryId: PrimaryWeaponId,
  secondaryId: SecondaryWeaponId,
): WeaponVariantSpec | null {
  if (slot === 1) return PRIMARY_WEAPONS[primaryId] ?? PRIMARY_WEAPONS.aw9;
  if (slot === 2) return SECONDARY_WEAPONS[secondaryId] ?? SECONDARY_WEAPONS.p226;
  return null;
}
