import { MapId } from './map';
import {
  ClientToServerMessage,
  RoomSnapshot,
  ServerToClientMessage,
  TeamId,
} from './multiplayerTypes';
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

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: ConnectionStatus = 'disconnected';
  private playerId: string | null = null;
  private room: RoomSnapshot | null = null;
  private error: string | null = null;
  private pendingQueue: ClientToServerMessage[] = [];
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

  public connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    this.status = 'connecting';
    this.error = null;
    this.emitState();

    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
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
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'room:joined') {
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
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
        this.status = 'disconnected';
        this.room = null;
        this.playerId = null;
        this.pendingQueue.length = 0;
        this.emitState();
      }
    };

    ws.onerror = () => {
      this.error = 'Помилка підключення до сервера матчу.';
      this.emitState();
    };
  }

  private send(msg: ClientToServerMessage) {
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
    this.connect();
    this.send({
      type: 'room:join',
      code: code.trim().toUpperCase(),
      team,
      nickname: loadout.nickname,
      characterSkin: loadout.characterSkin,
      weaponSkins: loadout.weaponSkins,
    });
  }

  public leaveRoom() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.room = null;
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
  ) {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'player:move',
        x,
        y,
        z,
        yaw,
        pitch,
        crouching,
        slot,
      } satisfies ClientToServerMessage),
    );
  }

  public sendShoot(
    slot: WeaponSlot,
    origin: { x: number; y: number; z: number },
    target: { x: number; y: number; z: number },
    scoped: boolean,
  ) {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'player:shoot',
        slot,
        origin,
        target,
        scoped,
      } satisfies ClientToServerMessage),
    );
  }

  public sendHit(
    targetId: string,
    damage: number,
    isHead: boolean,
    weapon: string,
    zone: string,
    armorPen = 0.72,
  ) {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'player:hit',
        targetId,
        damage,
        isHead,
        weapon,
        zone,
        armorPen,
      } satisfies ClientToServerMessage),
    );
  }

  public sendBarrelExplode(barrelId: string) {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'barrel:explode',
        barrelId,
      } satisfies ClientToServerMessage),
    );
  }

  public sendBombPlant(site: 'A' | 'B', x: number, y: number, z: number) {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'bomb:plant',
        site,
        x,
        y,
        z,
      } satisfies ClientToServerMessage),
    );
  }

  public sendBombDefuse() {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'bomb:defuse' } satisfies ClientToServerMessage));
  }

  public sendGrenadeThrow(
    grenadeType: 'he' | 'smoke' | 'flash',
    origin: { x: number; y: number; z: number },
    vel: { x: number; y: number; z: number },
  ) {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'grenade:throw',
        grenadeType,
        origin,
        vel,
      } satisfies ClientToServerMessage),
    );
  }
}

export const mpClient = new MultiplayerClient();
