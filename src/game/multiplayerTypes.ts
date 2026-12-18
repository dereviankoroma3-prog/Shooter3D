import type { MapId } from './map';
import type { CharacterSkinId, WeaponSkinId } from './skins';
import type { WeaponSlot } from './weapons';

export type GameMode = 'training' | 'match';
export type TeamId = 'T' | 'CT';

export interface RoomPlayerSnapshot {
  id: string;
  nickname: string;
  team: TeamId;
  characterSkin: CharacterSkinId;
  weaponSkins: {
    1: WeaponSkinId;
    2: WeaponSkinId;
    3: WeaponSkinId;
  };
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
  slot: WeaponSlot;
  hp: number;
  armor: number;
  alive: boolean;
  kills: number;
  headshots: number;
  damageDealt: number;
  godMode?: boolean;
}

export interface RoomSnapshot {
  code: string;
  hostId: string;
  mapId: MapId;
  round: number;
  tScore: number;
  ctScore: number;
  roundTime: number;
  bombState: 'idle' | 'planted' | 'exploded' | 'defused';
  bombTimer: number;
  plantedSite: 'A' | 'B' | null;
  plantedPos: { x: number; y: number; z: number } | null;
  roundBanner: { winner: TeamId; reason: string } | null;
  explodedBarrels: string[];
  players: RoomPlayerSnapshot[];
}

export type ClientToServerMessage =
  | {
      type: 'room:create';
      mapId: MapId;
      team: TeamId;
      nickname: string;
      characterSkin: CharacterSkinId;
      weaponSkins: { 1: WeaponSkinId; 2: WeaponSkinId; 3: WeaponSkinId };
    }
  | {
      type: 'room:join';
      code: string;
      team: TeamId;
      nickname: string;
      characterSkin: CharacterSkinId;
      weaponSkins: { 1: WeaponSkinId; 2: WeaponSkinId; 3: WeaponSkinId };
    }
  | { type: 'room:leave' }
  | { type: 'room:switch_team'; team: TeamId }
  | { type: 'room:set_map'; mapId: MapId }
  | {
      type: 'room:update_loadout';
      nickname: string;
      characterSkin: CharacterSkinId;
      weaponSkins: { 1: WeaponSkinId; 2: WeaponSkinId; 3: WeaponSkinId };
    }
  | {
      type: 'player:move';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      crouching: boolean;
      slot: WeaponSlot;
      godMode?: boolean;
    }
  | {
      type: 'player:shoot';
      slot: WeaponSlot;
      origin: { x: number; y: number; z: number };
      target: { x: number; y: number; z: number };
      scoped: boolean;
    }
  | {
      type: 'player:hit';
      targetId: string;
      damage: number;
      isHead: boolean;
      weapon: string;
      zone: string;
      armorPen?: number;
    }
  | {
      type: 'bomb:plant';
      site: 'A' | 'B';
      x: number;
      y: number;
      z: number;
    }
  | { type: 'bomb:defuse' }
  | { type: 'barrel:explode'; barrelId: string }
  | {
      type: 'grenade:throw';
      grenadeType: 'he' | 'smoke' | 'flash';
      origin: { x: number; y: number; z: number };
      vel: { x: number; y: number; z: number };
    };

export type ServerToClientMessage =
  | { type: 'room:joined'; playerId: string; room: RoomSnapshot }
  | { type: 'room:state'; room: RoomSnapshot }
  | { type: 'room:error'; message: string }
  | {
      type: 'player:moved';
      playerId: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      crouching: boolean;
      slot: WeaponSlot;
    }
  | {
      type: 'player:shot';
      playerId: string;
      slot: WeaponSlot;
      origin: { x: number; y: number; z: number };
      target: { x: number; y: number; z: number };
      scoped: boolean;
    }
  | {
      type: 'player:damaged';
      targetId: string;
      attackerId: string;
      hp: number;
      armor: number;
    }
  | {
      type: 'player:killed';
      targetId: string;
      attackerId: string;
      attackerName: string;
      targetName: string;
      attackerTeam: TeamId;
      targetTeam: TeamId;
      weapon: string;
      zone: string;
      headshot: boolean;
    }
  | {
      type: 'grenade:spawned';
      playerId: string;
      grenadeType: 'he' | 'smoke' | 'flash';
      origin: { x: number; y: number; z: number };
      vel: { x: number; y: number; z: number };
    }
  | { type: 'barrel:exploded'; barrelId: string; playerId: string }
  | { type: 'round:reset'; room: RoomSnapshot }
  | { type: 'bomb:exploded'; room: RoomSnapshot };
