import Peer, { DataConnection } from 'peerjs';
import { MapId } from './map';
import {
  ClientToServerMessage,
  RoomSnapshot,
  ServerToClientMessage,
  TeamId,
} from './multiplayerTypes';
import { P2P_ICE_SERVERS, P2P_PEER_PREFIX, P2PRoomHost } from './p2pRoomHost';
import { PlayerLoadout } from './skins';
import { WeaponSlot } from './weapons';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

type StateListener = (state: {
  status: ConnectionStatus;
  playerId: string | null;
  room: RoomSnapshot | null;
  error: string | null;
}) => void;

type EventListener = (msg: ServerToClientMessage) => void;

function isKnownStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.github.io') || window.location.protocol === 'file:';
}

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private wsEverOpened = false;
  private p2pHost: P2PRoomHost | null = null;
  private p2pGuestPeer: Peer | null = null;
  private p2pGuestConn: DataConnection | null = null;
  private transport: 'ws' | 'p2p-host' | 'p2p-guest' | null = null;

  private status: ConnectionStatus = 'disconnected';
  private playerId: string | null = null;
  private room: RoomSnapshot | null = null;
  private error: string | null = null;
  private pendingQueue: ClientToServerMessage[] = [];
  private lastStartAction:
    | { kind: 'create'; mapId: MapId; team: TeamId; loadout: PlayerLoadout }
    | { kind: 'join'; code: string; team: TeamId; loadout: PlayerLoadout }
    | null = null;

  private stateListeners = new Set<StateListener>();
  private eventListeners = new Set<EventListener>();

  private emitState() {
    const snap = {
      status: this.status,
      playerId: this.playerId,
      room: this.room,
      error: this.error,
    };
    this.stateListeners.forEach((fn) => fn(snap));
  }

  public getSnapshot() {
    return {
      status: this.status,
      playerId: this.playerId,
      room: this.room,
      error: this.error,
    };
  }

  public subscribeState(fn: StateListener): () => void {
    this.stateListeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.stateListeners.delete(fn);
    };
  }

  public subscribeEvents(fn: EventListener): () => void {
    this.eventListeners.add(fn);
    return () => {
      this.eventListeners.delete(fn);
    };
  }

  public clearError() {
    this.error = null;
    this.emitState();
  }

  private handleServerMessage(msg: ServerToClientMessage) {
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'room:joined') {
      this.status = 'connected';
      this.playerId = msg.playerId;
      this.room = msg.room;
      this.error = null;
      this.emitState();
    } else if (msg.type === 'room:state' || msg.type === 'round:reset' || msg.type === 'bomb:exploded') {
      this.room = msg.room;
      this.emitState();
    } else if (msg.type === 'room:error') {
      this.error = msg.message;
      this.emitState();
    }

    this.eventListeners.forEach((fn) => fn(msg));
  }

  private teardownP2P() {
    if (this.p2pHost) {
      this.p2pHost.destroy();
      this.p2pHost = null;
    }
    if (this.p2pGuestConn) {
      try {
        this.p2pGuestConn.close();
      } catch {
        // ignore
      }
      this.p2pGuestConn = null;
    }
    if (this.p2pGuestPeer) {
      try {
        this.p2pGuestPeer.destroy();
      } catch {
        // ignore
      }
      this.p2pGuestPeer = null;
    }
    if (this.transport === 'p2p-host' || this.transport === 'p2p-guest') {
      this.transport = null;
    }
  }

  private teardownWs() {
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.wsEverOpened = false;
    if (this.transport === 'ws') {
      this.transport = null;
    }
  }

  private startP2PHost(mapId: MapId, team: TeamId, loadout: PlayerLoadout) {
    this.teardownWs();
    this.teardownP2P();
    this.transport = 'p2p-host';
    this.status = 'connecting';
    this.error = null;
    this.emitState();

    const host = new P2PRoomHost(
      (msg) => this.handleServerMessage(msg),
      (errMessage) => {
        if (this.p2pHost === host) {
          this.p2pHost = null;
          this.transport = null;
          this.status = 'disconnected';
          this.room = null;
          this.playerId = null;
          this.error = errMessage;
          this.emitState();
        }
      },
    );
    this.p2pHost = host;
    host.start(mapId, team, loadout);
  }

  private startP2PGuest(code: string, team: TeamId, loadout: PlayerLoadout) {
    const cleanCode = code.trim().toUpperCase().slice(0, 8);
    if (!cleanCode) {
      this.error = 'Введіть код кімнати.';
      this.emitState();
      return;
    }

    this.teardownWs();
    this.teardownP2P();
    this.transport = 'p2p-guest';
    this.status = 'connecting';
    this.error = null;
    this.emitState();

    const peer = new Peer({
      debug: 0,
      config: { iceServers: P2P_ICE_SERVERS },
    });
    this.p2pGuestPeer = peer;

    let joinedRoom = false;
    const timeout = window.setTimeout(() => {
      if (!joinedRoom && this.p2pGuestPeer === peer) {
        this.teardownP2P();
        this.status = 'disconnected';
        this.error = `Кімнату з кодом "${cleanCode}" не знайдено або хост не відповідає.`;
        this.emitState();
      }
    }, 10000);

    peer.on('open', () => {
      if (this.p2pGuestPeer !== peer) return;
      const conn = peer.connect(`${P2P_PEER_PREFIX}${cleanCode}`, { reliable: true });
      this.p2pGuestConn = conn;

      conn.on('open', () => {
        if (this.p2pGuestConn !== conn) return;
        this.status = 'connected';
        const joinMsg: ClientToServerMessage = {
          type: 'room:join',
          code: cleanCode,
          team,
          nickname: loadout.nickname,
          characterSkin: loadout.characterSkin,
          weaponSkins: loadout.weaponSkins,
        };
        conn.send(JSON.stringify(joinMsg));
      });

      conn.on('data', (raw) => {
        let msg: ServerToClientMessage | null = null;
        if (typeof raw === 'string') {
          try {
            msg = JSON.parse(raw) as ServerToClientMessage;
          } catch {
            return;
          }
        } else if (raw && typeof raw === 'object') {
          msg = raw as ServerToClientMessage;
        }
        if (!msg || typeof msg.type !== 'string') return;
        if (msg.type === 'room:joined') {
          joinedRoom = true;
          window.clearTimeout(timeout);
        } else if (msg.type === 'room:error') {
          window.clearTimeout(timeout);
        }
        this.handleServerMessage(msg);
      });

      conn.on('close', () => {
        if (this.p2pGuestConn !== conn) return;
        window.clearTimeout(timeout);
        this.teardownP2P();
        this.status = 'disconnected';
        const wasInRoom = Boolean(this.room);
        this.room = null;
        this.playerId = null;
        if (wasInRoom) {
          this.error = 'Хост кімнати завершив матч.';
        }
        this.emitState();
      });

      conn.on('error', () => {
        if (this.p2pGuestConn !== conn) return;
        window.clearTimeout(timeout);
        this.teardownP2P();
        this.status = 'disconnected';
        this.room = null;
        this.playerId = null;
        this.error = `Не вдалося підключитись до кімнати "${cleanCode}".`;
        this.emitState();
      });
    });

    peer.on('error', (err) => {
      if (this.p2pGuestPeer !== peer) return;
      window.clearTimeout(timeout);
      const errType = (err as { type?: string })?.type;
      this.teardownP2P();
      this.status = 'disconnected';
      this.room = null;
      this.playerId = null;
      this.error =
        errType === 'peer-unavailable'
          ? `Кімнату з кодом "${cleanCode}" не знайдено.`
          : 'Помилка P2P-підключення до кімнати.';
      this.emitState();
    });
  }

  public connect() {
    if (isKnownStaticHost()) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const customWs = import.meta.env.VITE_WS_URL as string | undefined;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = customWs && customWs.trim() ? customWs.trim() : `${proto}//${window.location.host}/ws`;

    this.teardownP2P();
    this.transport = 'ws';
    this.wsEverOpened = false;
    this.status = 'connecting';
    this.error = null;
    this.emitState();

    const ws = new WebSocket(url);
    this.ws = ws;
    let fallbackTriggered = false;

    const tryP2PFallback = (): boolean => {
      if (fallbackTriggered || this.wsEverOpened || !this.lastStartAction) return false;
      fallbackTriggered = true;
      const action = this.lastStartAction;
      this.lastStartAction = null;
      this.pendingQueue.length = 0;
      this.teardownWs();
      if (action.kind === 'create') {
        this.startP2PHost(action.mapId, action.team, action.loadout);
      } else {
        this.startP2PGuest(action.code, action.team, action.loadout);
      }
      return true;
    };

    ws.onopen = () => {
      this.wsEverOpened = true;
      this.status = 'connected';
      this.emitState();
      while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
        const msg = this.pendingQueue.shift()!;
        ws.send(JSON.stringify(msg));
      }
    };

    ws.onmessage = (evt) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(evt.data)) as ServerToClientMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      if (!this.wsEverOpened && tryP2PFallback()) return;
      this.ws = null;
      if (this.transport === 'ws') this.transport = null;
      this.status = 'disconnected';
      this.room = null;
      this.playerId = null;
      this.pendingQueue.length = 0;
      this.emitState();
    };

    ws.onerror = () => {
      if (this.ws !== ws) return;
      if (!this.wsEverOpened && tryP2PFallback()) return;
      this.error = 'Помилка підключення до сервера матчу.';
      this.emitState();
    };
  }

  private send(msg: ClientToServerMessage) {
    if (this.transport === 'p2p-host' && this.p2pHost) {
      this.p2pHost.handleLocalMessage(msg);
      return;
    }
    if (this.transport === 'p2p-guest') {
      if (this.p2pGuestConn && this.p2pGuestConn.open) {
        this.p2pGuestConn.send(JSON.stringify(msg));
      }
      return;
    }
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
      this.connect();
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      this.pendingQueue.push(msg);
    }
  }

  public createRoom(mapId: MapId, team: TeamId, loadout: PlayerLoadout) {
    this.error = null;
    this.lastStartAction = { kind: 'create', mapId, team, loadout };

    if (isKnownStaticHost()) {
      this.startP2PHost(mapId, team, loadout);
      return;
    }

    this.connect();
    this.send({
      type: 'room:create',
      mapId,
      team,
      nickname: loadout.nickname,
      characterSkin: loadout.characterSkin,
      weaponSkins: loadout.weaponSkins,
    });
  }

  public joinRoom(code: string, team: TeamId, loadout: PlayerLoadout) {
    this.error = null;
    const cleanCode = code.trim().toUpperCase();
    this.lastStartAction = { kind: 'join', code: cleanCode, team, loadout };

    if (isKnownStaticHost()) {
      this.startP2PGuest(cleanCode, team, loadout);
      return;
    }

    this.connect();
    this.send({
      type: 'room:join',
      code: cleanCode,
      team,
      nickname: loadout.nickname,
      characterSkin: loadout.characterSkin,
      weaponSkins: loadout.weaponSkins,
    });
  }

  public leaveRoom() {
    this.lastStartAction = null;
    if (this.transport === 'p2p-host' || this.transport === 'p2p-guest') {
      if (this.transport === 'p2p-guest' && this.p2pGuestConn?.open) {
        this.p2pGuestConn.send(JSON.stringify({ type: 'room:leave' } satisfies ClientToServerMessage));
      }
      this.teardownP2P();
      this.status = 'disconnected';
    } else if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.room = null;
    this.playerId = null;
    this.error = null;
    this.emitState();
  }

  public switchTeam(team: TeamId) {
    if (!this.room) return;
    this.send({ type: 'room:switch_team', team });
  }

  public setRoomMap(mapId: MapId) {
    if (!this.room) return;
    this.send({ type: 'room:set_map', mapId });
  }

  public updateLoadout(loadout: PlayerLoadout) {
    if (!this.room) return;
    this.send({
      type: 'room:update_loadout',
      nickname: loadout.nickname,
      characterSkin: loadout.characterSkin,
      weaponSkins: loadout.weaponSkins,
    });
  }

  public sendMove(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    crouching: boolean,
    slot: WeaponSlot,
    godMode?: boolean,
  ) {
    if (!this.room) return;
    this.sendReliableOrActive({
      type: 'player:move',
      x,
      y,
      z,
      yaw,
      pitch,
      crouching,
      slot,
      godMode: Boolean(godMode),
    });
  }

  private sendReliableOrActive(msg: ClientToServerMessage) {
    if (this.transport === 'p2p-host' && this.p2pHost) {
      this.p2pHost.handleLocalMessage(msg);
      return;
    }
    if (this.transport === 'p2p-guest') {
      if (this.p2pGuestConn && this.p2pGuestConn.open) {
        this.p2pGuestConn.send(JSON.stringify(msg));
      }
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public sendShoot(
    slot: WeaponSlot,
    origin: { x: number; y: number; z: number },
    target: { x: number; y: number; z: number },
    scoped: boolean,
  ) {
    if (!this.room) return;
    this.sendReliableOrActive({
      type: 'player:shoot',
      slot,
      origin,
      target,
      scoped,
    });
  }

  public sendHit(
    targetId: string,
    damage: number,
    isHead: boolean,
    weapon: string,
    zone: string,
    armorPen = 0.72,
  ) {
    if (!this.room) return;
    this.sendReliableOrActive({
      type: 'player:hit',
      targetId,
      damage,
      isHead,
      weapon,
      zone,
      armorPen,
    });
  }

  public sendBarrelExplode(barrelId: string) {
    if (!this.room) return;
    this.sendReliableOrActive({
      type: 'barrel:explode',
      barrelId,
    });
  }

  public sendBombPlant(site: 'A' | 'B', x: number, y: number, z: number) {
    if (!this.room) return;
    this.sendReliableOrActive({
      type: 'bomb:plant',
      site,
      x,
      y,
      z,
    });
  }

  public sendBombDefuse() {
    if (!this.room) return;
    this.sendReliableOrActive({ type: 'bomb:defuse' });
  }

  public sendGrenadeThrow(
    grenadeType: 'he' | 'smoke' | 'flash',
    origin: { x: number; y: number; z: number },
    vel: { x: number; y: number; z: number },
  ) {
    if (!this.room) return;
    this.sendReliableOrActive({
      type: 'grenade:throw',
      grenadeType,
      origin,
      vel,
    });
  }
}

export const mpClient = new MultiplayerClient();
