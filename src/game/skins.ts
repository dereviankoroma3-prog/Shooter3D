export type CharacterSkinId = 'sandstorm' | 'cobalt' | 'crimson' | 'arctic' | 'gold';
export type WeaponSkinId = 'standard' | 'dragon' | 'asiimov' | 'hyper' | 'crimson_web' | 'fade';

export interface CharacterSkin {
  id: CharacterSkinId;
  name: string;
  torsoColor: number;
  headColor: number;
  legColor: number;
  visorColor: number;
  swatchPrimary: string;
  swatchSecondary: string;
}

export interface WeaponSkin {
  id: WeaponSkinId;
  name: string;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  metalness: number;
  roughness: number;
  swatchPrimary: string;
  swatchAccent: string;
}

export const CHARACTER_SKINS: CharacterSkin[] = [
  {
    id: 'sandstorm',
    name: 'Піщаний штурмовик',
    torsoColor: 0x8f6b47,
    headColor: 0x3b3833,
    legColor: 0x4b4339,
    visorColor: 0xf59e0b,
    swatchPrimary: '#8f6b47',
    swatchSecondary: '#f59e0b',
  },
  {
    id: 'cobalt',
    name: 'Кобальт SWAT',
    torsoColor: 0x264b73,
    headColor: 0x1e293b,
    legColor: 0x273445,
    visorColor: 0x38bdf8,
    swatchPrimary: '#264b73',
    swatchSecondary: '#38bdf8',
  },
  {
    id: 'crimson',
    name: 'Багряний фантом',
    torsoColor: 0x7f1d1d,
    headColor: 0x1c1917,
    legColor: 0x292524,
    visorColor: 0xf43f5e,
    swatchPrimary: '#7f1d1d',
    swatchSecondary: '#f43f5e',
  },
  {
    id: 'arctic',
    name: 'Арктичний привид',
    torsoColor: 0xcbd5e1,
    headColor: 0x64748b,
    legColor: 0x94a3b8,
    visorColor: 0x22d3ee,
    swatchPrimary: '#cbd5e1',
    swatchSecondary: '#22d3ee',
  },
  {
    id: 'gold',
    name: 'Золотий авангард',
    torsoColor: 0x27272a,
    headColor: 0x18181b,
    legColor: 0x1f1f23,
    visorColor: 0xfacc15,
    swatchPrimary: '#27272a',
    swatchSecondary: '#facc15',
  },
];

export const WEAPON_SKINS: WeaponSkin[] = [
  {
    id: 'standard',
    name: 'Стандарт',
    primaryColor: 0x354639,
    secondaryColor: 0x2a2e33,
    accentColor: 0xd97706,
    metalness: 0.75,
    roughness: 0.35,
    swatchPrimary: '#354639',
    swatchAccent: '#d97706',
  },
  {
    id: 'dragon',
    name: 'Золотий дракон',
    primaryColor: 0xd4a024,
    secondaryColor: 0x24201c,
    accentColor: 0xfef08a,
    metalness: 0.88,
    roughness: 0.24,
    swatchPrimary: '#d4a024',
    swatchAccent: '#fef08a',
  },
  {
    id: 'asiimov',
    name: 'Білий Азімов',
    primaryColor: 0xf1f5f9,
    secondaryColor: 0x1e293b,
    accentColor: 0xf97316,
    metalness: 0.25,
    roughness: 0.45,
    swatchPrimary: '#f1f5f9',
    swatchAccent: '#f97316',
  },
  {
    id: 'hyper',
    name: 'Неоновий звір',
    primaryColor: 0x0f766e,
    secondaryColor: 0x311042,
    accentColor: 0x2dd4bf,
    metalness: 0.6,
    roughness: 0.3,
    swatchPrimary: '#0f766e',
    swatchAccent: '#2dd4bf',
  },
  {
    id: 'crimson_web',
    name: 'Багряна павутина',
    primaryColor: 0x991b1b,
    secondaryColor: 0x18181b,
    accentColor: 0xef4444,
    metalness: 0.55,
    roughness: 0.28,
    swatchPrimary: '#991b1b',
    swatchAccent: '#ef4444',
  },
  {
    id: 'fade',
    name: 'Титан Fade',
    primaryColor: 0xec4899,
    secondaryColor: 0x6366f1,
    accentColor: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.18,
    swatchPrimary: '#ec4899',
    swatchAccent: '#fbbf24',
  },
];

export interface PlayerLoadout {
  nickname: string;
  characterSkin: CharacterSkinId;
  weaponSkins: {
    1: WeaponSkinId;
    2: WeaponSkinId;
    3: WeaponSkinId;
  };
}

export const DEFAULT_LOADOUT: PlayerLoadout = {
  nickname: 'Гравець',
  characterSkin: 'sandstorm',
  weaponSkins: {
    1: 'standard',
    2: 'standard',
    3: 'fade',
  },
};

export function getCharacterSkin(id: CharacterSkinId): CharacterSkin {
  return CHARACTER_SKINS.find((s) => s.id === id) ?? CHARACTER_SKINS[0];
}

export function getWeaponSkin(id: WeaponSkinId): WeaponSkin {
  return WEAPON_SKINS.find((s) => s.id === id) ?? WEAPON_SKINS[0];
}
