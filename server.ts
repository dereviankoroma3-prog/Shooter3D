import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import type { MapId } from './src/game/map';
import type { CharacterSkinId, WeaponSkinId } from './src/game/skins';
import type { WeaponSlot } from './src/game/weapons';
import type {
  ClientToServerMessage,
  RoomPlayerSnapshot,
  RoomSnapshot,
  ServerToClientMessage,
  TeamId,
} from './src/game/multiplayerTypes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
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

interface ServerPlayer extends RoomPlayerSnapshot {
  ws: WebSocket;
}

interface ServerRoom {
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
  players: Map<string, ServerPlayer>;
}

const rooms = new Map<string, ServerRoom>();
const clientMeta = new Map<WebSocket, { playerId: string; roomCode: string | null }>();

let playerSeq = 1;

function randomRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `R${Date.now().toString().slice(-4)}`;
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

function toRoomSnapshot(room: ServerRoom): RoomSnapshot {
  const players: RoomPlayerSnapshot[] = [];
  for (const p of room.players.values()) {
    players.push({
      id: p.id,
      nickname: p.nickname,
      team: p.team,
      characterSkin: p.characterSkin,
      weaponSkins: { ...p.weaponSkins },
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      crouching: p.crouching,
      slot: p.slot,
      hp: p.hp,
      armor: p.armor,
      alive: p.alive,
      kills: p.kills,
      headshots: p.headshots,
      damageDealt: p.damageDealt,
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

function sendMsg(ws: WebSocket, msg: ServerToClientMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: ServerRoom, msg: ServerToClientMessage, excludePlayerId?: string) {
  const raw = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (excludePlayerId && p.id === excludePlayerId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

function resetRoomRound(room: ServerRoom, fullMatchReset: boolean) {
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

  broadcastRoom(room, { type: 'round:reset', room: toRoomSnapshot(room) });
}

function finishRoomRound(room: ServerRoom, winner: TeamId, reason: string) {
  if (room.roundBanner) return;
  room.roundBanner = { winner, reason };
  room.roundResetAt = Date.now() + 3400;
  if (winner === 'T') room.tScore += 1;
  else room.ctScore += 1;
  broadcastRoom(room, { type: 'room:state', room: toRoomSnapshot(room) });
}

function leaveCurrentRoom(ws: WebSocket) {
  const meta = clientMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  room.players.delete(meta.playerId);
  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === meta.playerId) {
    const nextHost = room.players.values().next().value;
    if (nextHost) room.hostId = nextHost.id;
  }
  broadcastRoom(room, { type: 'room:state', room: toRoomSnapshot(room) });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const playerId = `p_${playerSeq++}_${Math.random().toString(36).slice(2, 6)}`;
    clientMeta.set(ws, { playerId, roomCode: null });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      const meta = clientMeta.get(ws);
      if (!meta) return;

      if (msg.type === 'room:create') {
        leaveCurrentRoom(ws);
        const code = randomRoomCode();
        const mapId = sanitizeMapId(msg.mapId);
        const team = sanitizeTeam(msg.team);
        const sp = getTeamSpawn(mapId, team, 0);

        const player: ServerPlayer = {
          id: meta.playerId,
          ws,
          nickname: sanitizeNickname(msg.nickname),
          team,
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
          alive: true,
          kills: 0,
          headshots: 0,
          damageDealt: 0,
        };

        const room: ServerRoom = {
          code,
          hostId: meta.playerId,
          mapId,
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
          players: new Map([[meta.playerId, player]]),
        };
        rooms.set(code, room);
        meta.roomCode = code;
        sendMsg(ws, { type: 'room:joined', playerId: meta.playerId, room: toRoomSnapshot(room) });
        return;
      }

      if (msg.type === 'room:join') {
        const cleanCode = typeof msg.code === 'string' ? msg.code.trim().toUpperCase().slice(0, 8) : '';
        const room = rooms.get(cleanCode);
        if (!room) {
          sendMsg(ws, { type: 'room:error', message: `Кімнату з кодом "${cleanCode || '—'}" не знайдено.` });
          return;
        }
        if (room.players.size >= 12) {
          sendMsg(ws, { type: 'room:error', message: 'Кімната вже заповнена (макс. 12 гравців).' });
          return;
        }

        leaveCurrentRoom(ws);
        const team = sanitizeTeam(msg.team);
        let teamCount = 0;
        for (const p of room.players.values()) {
          if (p.team === team) teamCount += 1;
        }
        const sp = getTeamSpawn(room.mapId, team, teamCount);

        const player: ServerPlayer = {
          id: meta.playerId,
          ws,
          nickname: sanitizeNickname(msg.nickname),
          team,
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
          alive: !room.roundBanner,
          kills: 0,
          headshots: 0,
          damageDealt: 0,
        };

        room.players.set(meta.playerId, player);
        meta.roomCode = room.code;
        const snap = toRoomSnapshot(room);
        sendMsg(ws, { type: 'room:joined', playerId: meta.playerId, room: snap });
        broadcastRoom(room, { type: 'room:state', room: snap }, meta.playerId);
        return;
      }

      if (msg.type === 'room:leave') {
        leaveCurrentRoom(ws);
        return;
      }

      if (!meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.playerId);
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
          broadcastRoom(room, { type: 'room:state', room: toRoomSnapshot(room) });
        }
        return;
      }

      if (msg.type === 'room:set_map') {
        if (room.hostId !== meta.playerId) return;
        const nextMap = sanitizeMapId(msg.mapId);
        if (nextMap !== room.mapId) {
          room.mapId = nextMap;
          resetRoomRound(room, true);
        }
        return;
      }

      if (msg.type === 'room:update_loadout') {
        player.nickname = sanitizeNickname(msg.nickname);
        player.characterSkin = sanitizeCharSkin(msg.characterSkin);
        player.weaponSkins = sanitizeWeaponSkins(msg.weaponSkins);
        broadcastRoom(room, { type: 'room:state', room: toRoomSnapshot(room) });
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
        broadcastRoom(
          room,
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
        broadcastRoom(
          room,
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
          broadcastRoom(room, {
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

        broadcastRoom(room, {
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

          broadcastRoom(room, {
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

          // Check team elimination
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
              // CT must still defuse the planted C4 unless bomb already resolved
              broadcastRoom(room, { type: 'room:state', room: toRoomSnapshot(room) });
            } else {
              finishRoomRound(
                room,
                player.team,
                `Усіх гравців команди ${target.team} ліквідовано`,
              );
            }
          } else {
            broadcastRoom(room, { type: 'room:state', room: toRoomSnapshot(room) });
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
        broadcastRoom(room, { type: 'room:state', room: toRoomSnapshot(room) });
        return;
      }

      if (msg.type === 'bomb:defuse') {
        if (!player.alive || player.team !== 'CT' || room.bombState !== 'planted' || room.roundBanner) return;
        room.bombState = 'defused';
        finishRoomRound(room, 'CT', `${player.nickname} знешкодив бомбу C4!`);
        return;
      }

      if (msg.type === 'barrel:explode') {
        if (!player.alive || room.roundBanner) return;
        const cleanId = typeof msg.barrelId === 'string' ? msg.barrelId.slice(0, 40) : '';
        if (!cleanId || room.explodedBarrels.has(cleanId)) return;
        room.explodedBarrels.add(cleanId);
        broadcastRoom(
          room,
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
        broadcastRoom(
          room,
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
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
      clientMeta.delete(ws);
    });
  });

  // Authoritative 5Hz room timer loop
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.players.size === 0) continue;

      if (room.roundBanner) {
        if (room.roundResetAt && now >= room.roundResetAt) {
          const matchFinished = room.tScore >= 5 || room.ctScore >= 5;
          room.round = matchFinished ? 1 : room.round + 1;
          resetRoomRound(room, matchFinished);
        }
        continue;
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
          broadcastRoom(room, { type: 'bomb:exploded', room: toRoomSnapshot(room) });
        }
      } else if (hasT && hasCT) {
        room.roundTime = Math.max(0, room.roundTime - 0.2);
        if (room.roundTime <= 0) {
          finishRoomRound(room, 'CT', 'Час раунду вичерпано');
        }
      }
    }
  }, 200);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
