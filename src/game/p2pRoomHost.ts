import Peer, { DataConnection } from 'peerjs';
import type { MapId } from './map';
import type {
  ClientToServerMessage,
  RoomPlayerSnapshot,
  RoomSnapshot,
  ServerToClientMessage,
  TeamId,
} from './multiplayerTypes';
import type { CharacterSkinId, PlayerLoadout, WeaponSkinId } from './skins';
import type { WeaponSlot } from './weapons';

const VALID_MAPS = new Set<MapId>(['sandstone', 'reactor', 'bazaar']);
const VALID_CHAR_SKINS = new Set<CharacterSkinId>([
  'sandstorm',
  'cobalt',
  'crimson',
  'arctic',
  'gold',
]);
const VALID_WEAPON_SKINS = new Set<WeaponSkinId>([
  'standard',
  'dragon',
  'asiimov',
  'hyper',
  'crimson_web',
  'fade',
]);

export const P2P_PEER_PREFIX = 'sandstone_tactical_room_';

export const P2P_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export function randomRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return 'Гравець';
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : 'Гравець';
}

function sanitizeMapId(raw: unknown): MapId {
  if (typeof raw === 'string' && VALID_MAPS.has(raw as MapId)) {
    return raw as MapId;
  }
  return 'sandstone';
}

function sanitizeTeam(raw: unknown): TeamId {
  return raw === 'CT' ? 'CT' : 'T';
}

function sanitizeCharSkin(raw: unknown): CharacterSkinId {
  if (typeof raw === 'string' && VALID_CHAR_SKINS.has(raw as CharacterSkinId)) {
    return raw as CharacterSkinId;
  }
  return 'sandstorm';
}

function sanitizeWeaponSkins(raw: unknown): { 1: WeaponSkinId; 2: WeaponSkinId; 3: WeaponSkinId } {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const pick = (k: string, fallback: WeaponSkinId): WeaponSkinId => {
    const val = obj[k];
    return typeof val === 'string' && VALID_WEAPON_SKINS.has(val as WeaponSkinId)
      ? (val as WeaponSkinId)
      : fallback;
  };
  return {
    1: pick('1', 'standard'),
    2: pick('2', 'standard'),
    3: pick('3', 'fade'),
  };
}

function sanitizeSlot(raw: unknown): WeaponSlot {
  if (raw === 2 || raw === 3 || raw === 4 || raw === 5) return raw;
  return 1;
}

function getTeamSpawn(mapId: MapId, team: TeamId, index: number): { x: number; y: number; z: number; yaw: number } {
  const offset = ((index % 5) - 2) * 3.2;
  if (team === 'T') {
    const z = mapId === 'reactor' ? -68 : -64;
    return { x: offset, y: 0, z, yaw: Math.PI };
  }
  if (mapId === 'sandstone') {
    return { x: offset, y: 1.0, z: 66, yaw: 0 };
  }
  if (mapId === 'reactor') {
    return { x: offset, y: 1.2, z: 68, yaw: 0 };
  }
  return { x: offset, y: 0, z: 48, yaw: 0 };
}

interface HostRoomState {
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
  roundResetAt: number | null;
  explodedBarrels: Set<string>;
  players: Map<string, RoomPlayerSnapshot>;
}

export class P2PRoomHost {
  private peer: Peer | null = null;
  private room: HostRoomState | null = null;
  private guestConns = new Map<string, DataConnection>();
  private tickTimer: number | null = null;
  private guestSeq = 1;
  private destroyed = false;
  private onLocalMessage: (msg: ServerToClientMessage) => void;
  private onFatalError: (message: string) => void;

  constructor(
    onLocalMessage: (msg: ServerToClientMessage) => void,
    onFatalError: (message: string) => void,
  ) {
    this.onLocalMessage = onLocalMessage;
    this.onFatalError = onFatalError;
  }

  public start(mapId: MapId, team: TeamId, loadout: PlayerLoadout) {
    this.tryCreatePeer(mapId, team, loadout, 0);
  }

  private tryCreatePeer(mapId: MapId, team: TeamId, loadout: PlayerLoadout, attempt: number) {
    if (this.destroyed) return;
    const code = randomRoomCode();
    const peer = new Peer(`${P2P_PEER_PREFIX}${code}`, {
      debug: 0,
      config: { iceServers: P2P_ICE_SERVERS },
    });
    this.peer = peer;

    let opened = false;
    const openTimeout = window.setTimeout(() => {
      if (!opened && !this.destroyed) {
        this.destroy();
        this.onFatalError('Не вдалося підключитися до P2P-сервера сигналізації.');
      }
    }, 10000);

    peer.on('open', () => {
      if (this.destroyed) {
        peer.destroy();
        return;
      }
      opened = true;
      window.clearTimeout(openTimeout);

      const hostId = `p2p_host_${Math.random().toString(36).slice(2, 7)}`;
      const cleanMap = sanitizeMapId(mapId);
      const cleanTeam = sanitizeTeam(team);
      const sp = getTeamSpawn(cleanMap, cleanTeam, 0);

      const hostPlayer: RoomPlayerSnapshot = {
        id: hostId,
        nickname: sanitizeNickname(loadout.nickname),
        team: cleanTeam,
        characterSkin: sanitizeCharSkin(loadout.characterSkin),
        weaponSkins: sanitizeWeaponSkins(loadout.weaponSkins),
        x: sp.x,
        y: sp.y,
        z: sp.z,
        yaw: sp.yaw,
        pitch: 0,
        crouching: false,
        slot: 1,
        hp: 100,
        armor: 100,
        alive: true,
        kills: 0,
        headshots: 0,
        damageDealt: 0,
      };

      this.room = {
        code,
        hostId,
        mapId: cleanMap,
        round: 1,
        tScore: 0,
        ctScore: 0,
        roundTime: 105,
        bombState: 'idle',
        bombTimer: 40,
        plantedSite: null,
        plantedPos: null,
        roundBanner: null,
        roundResetAt: null,
        explodedBarrels: new Set<string>(),
        players: new Map([[hostId, hostPlayer]]),
      };

      this.startTimerLoop();
      this.onLocalMessage({
        type: 'room:joined',
        playerId: hostId,
        room: this.toSnapshot(),
      });
    });

    peer.on('connection', (conn) => {
      if (this.destroyed || !this.room) {
        conn.close();
        return;
      }
      const guestId = `p2p_${this.guestSeq++}_${Math.random().toString(36).slice(2, 6)}`;
      let joined = false;

      conn.on('data', (raw) => {
        let msg: ClientToServerMessage | null = null;
        if (typeof raw === 'string') {
          try {
            msg = JSON.parse(raw) as ClientToServerMessage;
          } catch {
            return;
          }
        } else if (raw && typeof raw === 'object') {
          msg = raw as ClientToServerMessage;
        }
        if (!msg || typeof msg.type !== 'string' || !this.room) return;

        if (msg.type === 'room:join') {
          if (joined) return;
          if (this.room.players.size >= 12) {
            this.sendToConn(conn, {
              type: 'room:error',
              message: 'Кімната вже заповнена (макс. 12 гравців).',
            });
            return;
          }
          const gTeam = sanitizeTeam(msg.team);
          let teamCount = 0;
          for (const p of this.room.players.values()) {
            if (p.team === gTeam) teamCount += 1;
          }
          const sp = getTeamSpawn(this.room.mapId, gTeam, teamCount);
          const guestPlayer: RoomPlayerSnapshot = {
            id: guestId,
            nickname: sanitizeNickname(msg.nickname),
            team: gTeam,
            characterSkin: sanitizeCharSkin(msg.characterSkin),
            weaponSkins: sanitizeWeaponSkins(msg.weaponSkins),
            x: sp.x,
            y: sp.y,
            z: sp.z,
            yaw: sp.yaw,
            pitch: 0,
            crouching: false,
            slot: 1,
            hp: 100,
            armor: 100,
            alive: !this.room.roundBanner,
            kills: 0,
            headshots: 0,
            damageDealt: 0,
          };

          joined = true;
          this.room.players.set(guestId, guestPlayer);
          this.guestConns.set(guestId, conn);

          const snap = this.toSnapshot();
          this.sendToConn(conn, { type: 'room:joined', playerId: guestId, room: snap });
          this.broadcast({ type: 'room:state', room: snap }, guestId);
          return;
        }

        if (!joined) return;
        this.handleMessage(guestId, msg);
      });

      const handleDisconnect = () => {
        if (!joined || !this.room) return;
        joined = false;
        this.guestConns.delete(guestId);
        this.room.players.delete(guestId);
        this.broadcast({ type: 'room:state', room: this.toSnapshot() });
      };

      conn.on('close', handleDisconnect);
      conn.on('error', handleDisconnect);
    });

    peer.on('error', (err) => {
      window.clearTimeout(openTimeout);
      const errType = (err as { type?: string })?.type;
      if (!opened && errType === 'unavailable-id' && attempt < 4) {
        try {
          peer.destroy();
        } catch {
          // ignore
        }
        this.tryCreatePeer(mapId, team, loadout, attempt + 1);
        return;
      }
      if (!opened && !this.destroyed) {
        this.destroy();
        this.onFatalError('Помилка підключення до P2P-сервера матчу.');
      }
    });
  }

  public handleLocalMessage(msg: ClientToServerMessage) {
    if (!this.room) return;
    this.handleMessage(this.room.hostId, msg);
  }

  private handleMessage(senderId: string, msg: ClientToServerMessage) {
    const room = this.room;
    if (!room) return;

    if (msg.type === 'room:leave') {
      if (senderId === room.hostId) {
        this.destroy();
      } else {
        const conn = this.guestConns.get(senderId);
        this.guestConns.delete(senderId);
        room.players.delete(senderId);
        try {
          conn?.close();
        } catch {
          // ignore
        }
        this.broadcast({ type: 'room:state', room: this.toSnapshot() });
      }
      return;
    }

    const player = room.players.get(senderId);
    if (!player) return;

    if (msg.type === 'room:switch_team') {
      const nextTeam = sanitizeTeam(msg.team);
      if (player.team !== nextTeam) {
        player.team = nextTeam;
        const sp = getTeamSpawn(room.mapId, nextTeam, room.players.size);
        player.x = sp.x;
        player.y = sp.y;
        player.z = sp.z;
        player.yaw = sp.yaw;
        player.hp = 100;
        player.armor = 100;
        player.alive = true;
        this.broadcast({ type: 'room:state', room: this.toSnapshot() });
      }
      return;
    }

    if (msg.type === 'room:set_map') {
      if (senderId !== room.hostId) return;
      const nextMap = sanitizeMapId(msg.mapId);
      if (nextMap !== room.mapId) {
        room.mapId = nextMap;
        this.resetRoomRound(true);
      }
      return;
    }

    if (msg.type === 'room:update_loadout') {
      player.nickname = sanitizeNickname(msg.nickname);
      player.characterSkin = sanitizeCharSkin(msg.characterSkin);
      player.weaponSkins = sanitizeWeaponSkins(msg.weaponSkins);
      this.broadcast({ type: 'room:state', room: this.toSnapshot() });
      return;
    }

    if (msg.type === 'player:move') {
      if (!Number.isFinite(msg.x) || !Number.isFinite(msg.y) || !Number.isFinite(msg.z)) return;
      if (!Number.isFinite(msg.yaw) || !Number.isFinite(msg.pitch)) return;
      player.x = Math.max(-95, Math.min(95, msg.x));
      player.y = Math.max(-2, Math.min(46, msg.y));
      player.z = Math.max(-95, Math.min(95, msg.z));
      player.yaw = msg.yaw;
      player.pitch = msg.pitch;
      player.crouching = Boolean(msg.crouching);
      player.slot = sanitizeSlot(msg.slot);
      player.godMode = Boolean(msg.godMode);
      this.broadcast(
        {
          type: 'player:moved',
          playerId: player.id,
          x: player.x,
          y: player.y,
          z: player.z,
          yaw: player.yaw,
          pitch: player.pitch,
          crouching: player.crouching,
          slot: player.slot,
        },
        player.id,
      );
      return;
    }

    if (msg.type === 'player:shoot') {
      if (!player.alive) return;
      const o = msg.origin;
      const t = msg.target;
      if (
        !o ||
        !t ||
        !Number.isFinite(o.x) ||
        !Number.isFinite(o.y) ||
        !Number.isFinite(o.z) ||
        !Number.isFinite(t.x) ||
        !Number.isFinite(t.y) ||
        !Number.isFinite(t.z)
      ) {
        return;
      }
      this.broadcast(
        {
          type: 'player:shot',
          playerId: player.id,
          slot: sanitizeSlot(msg.slot),
          origin: { x: o.x, y: o.y, z: o.z },
          target: { x: t.x, y: t.y, z: t.z },
          scoped: Boolean(msg.scoped),
        },
        player.id,
      );
      return;
    }

    if (msg.type === 'player:hit') {
      if (!player.alive || room.roundBanner) return;
      const target = room.players.get(msg.targetId);
      if (!target || !target.alive || target.team === player.team) return;
      const rawDmg = Number.isFinite(msg.damage) ? Math.max(1, Math.min(300, Math.round(msg.damage))) : 0;
      if (rawDmg <= 0) return;

      if (target.godMode) {
        target.hp = 100;
        this.broadcast({
          type: 'player:damaged',
          targetId: target.id,
          attackerId: player.id,
          hp: 100,
          armor: target.armor,
        });
        return;
      }

      const pen =
        typeof msg.armorPen === 'number' && Number.isFinite(msg.armorPen)
          ? Math.max(0.45, Math.min(0.96, msg.armorPen))
          : 0.68;
      const absorbed = target.armor > 0 ? Math.round(rawDmg * (1 - pen)) : 0;
      target.armor = Math.max(0, target.armor - absorbed);
      const applied = Math.max(1, rawDmg - absorbed);
      target.hp = Math.max(0, target.hp - applied);
      player.damageDealt += applied;

      this.broadcast({
        type: 'player:damaged',
        targetId: target.id,
        attackerId: player.id,
        hp: target.hp,
        armor: target.armor,
      });

      if (target.hp <= 0) {
        target.alive = false;
        player.kills += 1;
        if (msg.isHead) player.headshots += 1;

        this.broadcast({
          type: 'player:killed',
          targetId: target.id,
          attackerId: player.id,
          attackerName: player.nickname,
          targetName: target.nickname,
          attackerTeam: player.team,
          targetTeam: target.team,
          weapon: typeof msg.weapon === 'string' ? msg.weapon.slice(0, 24) : 'Зброя',
          zone: typeof msg.zone === 'string' ? msg.zone.slice(0, 24) : 'Карта',
          headshot: Boolean(msg.isHead),
        });

        let targetTeamAlive = 0;
        let targetTeamTotal = 0;
        for (const p of room.players.values()) {
          if (p.team === target.team) {
            targetTeamTotal += 1;
            if (p.alive) targetTeamAlive += 1;
          }
        }
        if (targetTeamTotal > 0 && targetTeamAlive === 0) {
          if (target.team === 'T' && room.bombState === 'planted') {
            this.broadcast({ type: 'room:state', room: this.toSnapshot() });
          } else {
            this.finishRoomRound(
              player.team,
              `Усіх гравців команди ${target.team} ліквідовано`,
            );
          }
        } else {
          this.broadcast({ type: 'room:state', room: this.toSnapshot() });
        }
      }
      return;
    }

    if (msg.type === 'bomb:plant') {
      if (!player.alive || player.team !== 'T' || room.bombState !== 'idle' || room.roundBanner) return;
      const site = msg.site === 'B' ? 'B' : 'A';
      if (!Number.isFinite(msg.x) || !Number.isFinite(msg.y) || !Number.isFinite(msg.z)) return;
      room.bombState = 'planted';
      room.bombTimer = 40;
      room.plantedSite = site;
      room.plantedPos = { x: msg.x, y: msg.y, z: msg.z };
      this.broadcast({ type: 'room:state', room: this.toSnapshot() });
      return;
    }

    if (msg.type === 'bomb:defuse') {
      if (!player.alive || player.team !== 'CT' || room.bombState !== 'planted' || room.roundBanner) return;
      room.bombState = 'defused';
      this.finishRoomRound('CT', `${player.nickname} знешкодив бомбу C4!`);
      return;
    }

    if (msg.type === 'barrel:explode') {
      if (!player.alive || room.roundBanner) return;
      const cleanId = typeof msg.barrelId === 'string' ? msg.barrelId.slice(0, 40) : '';
      if (!cleanId || room.explodedBarrels.has(cleanId)) return;
      room.explodedBarrels.add(cleanId);
      this.broadcast(
        { type: 'barrel:exploded', barrelId: cleanId, playerId: player.id },
        player.id,
      );
      return;
    }

    if (msg.type === 'grenade:throw') {
      if (!player.alive) return;
      const gType =
        msg.grenadeType === 'smoke' ? 'smoke' : msg.grenadeType === 'flash' ? 'flash' : 'he';
      const o = msg.origin;
      const v = msg.vel;
      if (
        !o ||
        !v ||
        !Number.isFinite(o.x) ||
        !Number.isFinite(o.y) ||
        !Number.isFinite(o.z) ||
        !Number.isFinite(v.x) ||
        !Number.isFinite(v.y) ||
        !Number.isFinite(v.z)
      ) {
        return;
      }
      this.broadcast(
        {
          type: 'grenade:spawned',
          playerId: player.id,
          grenadeType: gType,
          origin: { x: o.x, y: o.y, z: o.z },
          vel: { x: v.x, y: v.y, z: v.z },
        },
        player.id,
      );
    }
  }

  private startTimerLoop() {
    if (this.tickTimer !== null) window.clearInterval(this.tickTimer);
    this.tickTimer = window.setInterval(() => {
      const room = this.room;
      if (!room || room.players.size === 0) return;
      const now = Date.now();

      if (room.roundBanner) {
        if (room.roundResetAt && now >= room.roundResetAt) {
          const matchFinished = room.tScore >= 5 || room.ctScore >= 5;
          room.round = matchFinished ? 1 : room.round + 1;
          this.resetRoomRound(matchFinished);
        }
        return;
      }

      let hasT = false;
      let hasCT = false;
      for (const p of room.players.values()) {
        if (p.team === 'T') hasT = true;
        else hasCT = true;
      }

      if (room.bombState === 'planted') {
        room.bombTimer = Math.max(0, room.bombTimer - 0.2);
        if (room.bombTimer <= 0) {
          room.bombState = 'exploded';
          room.roundBanner = { winner: 'T', reason: 'Бомба C4 вибухнула' };
          room.roundResetAt = now + 3400;
          room.tScore += 1;
          this.broadcast({ type: 'bomb:exploded', room: this.toSnapshot() });
        }
      } else if (hasT && hasCT) {
        room.roundTime = Math.max(0, room.roundTime - 0.2);
        if (room.roundTime <= 0) {
          this.finishRoomRound('CT', 'Час раунду вичерпано');
        }
      }
    }, 200);
  }

  private resetRoomRound(fullMatchReset: boolean) {
    const room = this.room;
    if (!room) return;
    if (fullMatchReset) {
      room.round = 1;
      room.tScore = 0;
      room.ctScore = 0;
      for (const p of room.players.values()) {
        p.kills = 0;
        p.headshots = 0;
        p.damageDealt = 0;
      }
    }
    room.roundTime = 105;
    room.bombState = 'idle';
    room.bombTimer = 40;
    room.plantedSite = null;
    room.plantedPos = null;
    room.roundBanner = null;
    room.roundResetAt = null;
    room.explodedBarrels.clear();

    let tIdx = 0;
    let ctIdx = 0;
    for (const p of room.players.values()) {
      const idx = p.team === 'T' ? tIdx++ : ctIdx++;
      const sp = getTeamSpawn(room.mapId, p.team, idx);
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.pitch = 0;
      p.crouching = false;
      p.hp = 100;
      p.armor = 100;
      p.alive = true;
    }

    this.broadcast({ type: 'round:reset', room: this.toSnapshot() });
  }

  private finishRoomRound(winner: TeamId, reason: string) {
    const room = this.room;
    if (!room || room.roundBanner) return;
    room.roundBanner = { winner, reason };
    room.roundResetAt = Date.now() + 3400;
    if (winner === 'T') room.tScore += 1;
    else room.ctScore += 1;
    this.broadcast({ type: 'room:state', room: this.toSnapshot() });
  }

  private toSnapshot(): RoomSnapshot {
    const room = this.room!;
    const players: RoomPlayerSnapshot[] = [];
    for (const p of room.players.values()) {
      players.push({
        ...p,
        weaponSkins: { ...p.weaponSkins },
      });
    }
    return {
      code: room.code,
      hostId: room.hostId,
      mapId: room.mapId,
      round: room.round,
      tScore: room.tScore,
      ctScore: room.ctScore,
      roundTime: room.roundTime,
      bombState: room.bombState,
      bombTimer: room.bombTimer,
      plantedSite: room.plantedSite,
      plantedPos: room.plantedPos ? { ...room.plantedPos } : null,
      roundBanner: room.roundBanner ? { ...room.roundBanner } : null,
      explodedBarrels: Array.from(room.explodedBarrels),
      players,
    };
  }

  private sendToConn(conn: DataConnection, msg: ServerToClientMessage) {
    if (conn.open) {
      conn.send(JSON.stringify(msg));
    }
  }

  private broadcast(msg: ServerToClientMessage, excludePlayerId?: string) {
    const room = this.room;
    if (!room) return;
    if (excludePlayerId !== room.hostId) {
      this.onLocalMessage(msg);
    }
    const raw = JSON.stringify(msg);
    for (const [id, conn] of this.guestConns.entries()) {
      if (excludePlayerId && id === excludePlayerId) continue;
      if (conn.open) {
        conn.send(raw);
      }
    }
  }

  public destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    for (const conn of this.guestConns.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.guestConns.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.room = null;
  }
}
