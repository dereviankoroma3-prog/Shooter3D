import * as THREE from 'three';
import { BotSpawnConfig, BoxCollider, RampCollider } from './map';

export interface TacticalBot {
  id: number;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  upperBodyPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  muzzleFlash: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  hp: number;
  maxHp: number;
  speed: number;
  spawn: BotSpawnConfig;
  phase: number;
  vy: number;
  strafeDir: number;
  stuckTimer: number;
  flashTimer: number;
  flinchAmount: number;
  blindTimer: number;
  shootCooldown: number;
  muzzleTimer: number;
  dying: boolean;
  deathTimer: number;
  deathFallDir: number;
  torsoMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  alive: boolean;
}

export function createBots(scene: THREE.Scene, spawns: BotSpawnConfig[]): {
  bots: TacticalBot[];
  allHitMeshes: THREE.Mesh[];
} {
  const bots: TacticalBot[] = [];
  const allHitMeshes: THREE.Mesh[] = [];

  const legMat = new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.78, metalness: 0.1 });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.35, metalness: 0.85 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.85,
    emissive: 0x0369a1,
    emissiveIntensity: 0.45,
  });
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffcf56 });
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const legsHitGeo = new THREE.BoxGeometry(0.68, 0.74, 0.44);
  const torsoHitGeo = new THREE.BoxGeometry(0.86, 0.74, 0.50);
  const headHitGeo = new THREE.SphereGeometry(0.27, 12, 10);

  spawns.forEach((spawn, index) => {
    const group = new THREE.Group();
    group.position.set(spawn.x, spawn.y, spawn.z);

    const bodyPivot = new THREE.Group();
    group.add(bodyPivot);

    const torsoMat = new THREE.MeshStandardMaterial({
      color: 0x2b4560,
      roughness: 0.65,
      metalness: 0.18,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x2f353d,
      roughness: 0.48,
      metalness: 0.42,
    });

    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.16, 0.72, 0);
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
    leftLeg.position.set(0, -0.36, 0);
    leftLeg.castShadow = true;
    leftLeg.userData = { botId: index, isHead: false };
    leftLegPivot.add(leftLeg);
    bodyPivot.add(leftLegPivot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.16, 0.72, 0);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
    rightLeg.position.set(0, -0.36, 0);
    rightLeg.castShadow = true;
    rightLeg.userData = { botId: index, isHead: false };
    rightLegPivot.add(rightLeg);
    bodyPivot.add(rightLegPivot);

    const legsHitbox = new THREE.Mesh(legsHitGeo, hitboxMat);
    legsHitbox.position.set(0, 0.37, 0);
    legsHitbox.userData = { botId: index, isHead: false };
    bodyPivot.add(legsHitbox);

    const upperBodyPivot = new THREE.Group();
    upperBodyPivot.position.set(0, 0.74, 0);
    bodyPivot.add(upperBodyPivot);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.34), torsoMat);
    torso.position.set(0, 0.34, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    torso.userData = { botId: index, isHead: false };
    upperBodyPivot.add(torso);

    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.36), legMat);
    shoulders.position.set(0, 0.62, 0);
    shoulders.userData = { botId: index, isHead: false };
    upperBodyPivot.add(shoulders);

    const torsoHitbox = new THREE.Mesh(torsoHitGeo, hitboxMat);
    torsoHitbox.position.set(0, 0.34, 0);
    torsoHitbox.userData = { botId: index, isHead: false };
    upperBodyPivot.add(torsoHitbox);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), headMat);
    head.position.set(0, 0.92, 0);
    head.castShadow = true;
    head.userData = { botId: index, isHead: true };
    upperBodyPivot.add(head);

    // Visor faces +Z (local forward when using lookAt)
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.12), visorMat);
    visor.position.set(0, 0.93, 0.15);
    visor.userData = { botId: index, isHead: true };
    upperBodyPivot.add(visor);

    const headHitbox = new THREE.Mesh(headHitGeo, hitboxMat);
    headHitbox.position.set(0, 0.93, 0);
    headHitbox.userData = { botId: index, isHead: true };
    upperBodyPivot.add(headHitbox);

    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.65), gunMat);
    rifle.position.set(0.32, 0.41, 0.25);
    upperBodyPivot.add(rifle);

    const muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), flashMat);
    muzzleFlash.position.set(0.32, 0.42, 0.64);
    muzzleFlash.visible = false;
    upperBodyPivot.add(muzzleFlash);

    scene.add(group);

    const hitMeshes = [headHitbox, torsoHitbox, legsHitbox];
    allHitMeshes.push(...hitMeshes);

    bots.push({
      id: index,
      group,
      bodyPivot,
      upperBodyPivot,
      leftLegPivot,
      rightLegPivot,
      muzzleFlash,
      hitMeshes,
      hp: 100,
      maxHp: 100,
      speed: 2.3 + (index % 3) * 0.5,
      spawn,
      phase: index * 1.1,
      vy: 0,
      strafeDir: index % 2 === 0 ? 1 : -1,
      stuckTimer: 0,
      flashTimer: 0,
      flinchAmount: 0,
      blindTimer: 0,
      shootCooldown: 1.2 + index * 0.35,
      muzzleTimer: 0,
      dying: false,
      deathTimer: 0,
      deathFallDir: index % 2 === 0 ? 1 : -1,
      torsoMat,
      headMat,
      alive: true,
    });
  });

  return { bots, allHitMeshes };
}

export function resetBotsForRound(bots: TacticalBot[]) {
  for (const bot of bots) {
    bot.alive = true;
    bot.dying = false;
    bot.hp = bot.maxHp;
    bot.vy = 0;
    bot.stuckTimer = 0;
    bot.blindTimer = 0;
    bot.flashTimer = 0;
    bot.flinchAmount = 0;
    bot.shootCooldown = 1.4 + Math.random() * 0.9;
    bot.muzzleFlash.visible = false;
    bot.group.visible = true;
    bot.group.position.set(bot.spawn.x, bot.spawn.y, bot.spawn.z);
    bot.group.rotation.set(0, 0, 0);
    bot.bodyPivot.rotation.set(0, 0, 0);
    bot.bodyPivot.position.set(0, 0, 0);
    bot.upperBodyPivot.rotation.set(0, 0, 0);
    bot.torsoMat.emissive.setHex(0x000000);
    bot.headMat.emissive.setHex(0x000000);
  }
}

export interface SmokeCloud {
  mesh: THREE.Group;
  position: THREE.Vector3;
  radius: number;
  life: number;
}

const _toPlayer = new THREE.Vector3();
const _botEye = new THREE.Vector3();
const _botRay = new THREE.Raycaster();

const BOT_RADIUS = 0.44;
const BOT_HEIGHT = 1.85;
const BOT_GRAVITY = 22.0;

function getBotSupportHeight(
  x: number,
  z: number,
  currentY: number,
  colliders: BoxCollider[],
  ramps: RampCollider[],
): number {
  let highest = 0;
  for (const r of ramps) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      const t = THREE.MathUtils.clamp((x - r.startX) / (r.endX - r.startX), 0, 1);
      const rampY = THREE.MathUtils.lerp(r.startY, r.endY, t);
      if (rampY <= currentY + 0.18 && rampY > highest) highest = rampY;
    }
  }
  for (const b of colliders) {
    if (!b.walkable) continue;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      if (b.maxY <= currentY + 0.16 && b.maxY > highest) highest = b.maxY;
    }
  }
  return highest;
}

function resolveBotHorizontal(pos: THREE.Vector3, colliders: BoxCollider[]) {
  const headY = pos.y + BOT_HEIGHT;
  for (let pass = 0; pass < 2; pass++) {
    for (const b of colliders) {
      const footY = pos.y + (b.walkable ? 0.34 : 0.05);
      if (headY <= b.minY || footY >= b.maxY) continue;
      const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < BOT_RADIUS * BOT_RADIUS) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = BOT_RADIUS - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(b.maxX - pos.x);
          const penFront = Math.abs(pos.z - b.minZ);
          const penBack = Math.abs(b.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) pos.x = b.minX - BOT_RADIUS;
          else if (minPen === penRight) pos.x = b.maxX + BOT_RADIUS;
          else if (minPen === penFront) pos.z = b.minZ - BOT_RADIUS;
          else pos.z = b.maxZ + BOT_RADIUS;
        }
      }
    }
  }
}

export function updateBotsCombat(
  bots: TacticalBot[],
  dt: number,
  playerPos: THREE.Vector3,
  playerAlive: boolean,
  plantedTarget: THREE.Vector3 | null,
  worldMeshes: THREE.Object3D[],
  colliders: BoxCollider[],
  ramps: RampCollider[],
  smokeClouds: SmokeCloud[],
  onBotShoot: (bot: TacticalBot, origin: THREE.Vector3, target: THREE.Vector3, hitPlayer: boolean) => void,
) {
  for (let i = 0; i < bots.length; i++) {
    const bot = bots[i];
    if (bot.dying) {
      bot.deathTimer += dt;
      const t = Math.min(1, bot.deathTimer / 0.38);
      const easeOut = 1 - Math.pow(1 - t, 3);
      bot.bodyPivot.rotation.x = -easeOut * (Math.PI / 2 - 0.08);
      bot.bodyPivot.rotation.z = easeOut * 0.25 * bot.deathFallDir;
      bot.bodyPivot.position.y = easeOut * 0.14;
      bot.muzzleFlash.visible = false;

      bot.vy -= BOT_GRAVITY * dt;
      bot.group.position.y += bot.vy * dt;
      const deathSupportY = getBotSupportHeight(
        bot.group.position.x,
        bot.group.position.z,
        bot.group.position.y,
        colliders,
        ramps,
      );
      if (bot.group.position.y <= deathSupportY) {
        bot.group.position.y = deathSupportY;
        bot.vy = 0;
      }

      if (bot.deathTimer >= 1.2) {
        bot.dying = false;
        bot.group.visible = false;
      }
      continue;
    }

    if (!bot.alive) continue;

    if (bot.flashTimer > 0) {
      bot.flashTimer -= dt;
      if (bot.flashTimer <= 0) {
        bot.torsoMat.emissive.setHex(0x000000);
        bot.headMat.emissive.setHex(0x000000);
      }
    }

    if (bot.muzzleTimer > 0) {
      bot.muzzleTimer -= dt;
      if (bot.muzzleTimer <= 0) bot.muzzleFlash.visible = false;
    }

    if (bot.blindTimer > 0) {
      bot.blindTimer = Math.max(0, bot.blindTimer - dt);
    }

    const prevX = bot.group.position.x;
    const prevZ = bot.group.position.z;

    if (bot.blindTimer <= 0) {
      if (plantedTarget) {
        // Rush toward planted C4 site with wall/crate collision & obstacle detouring
        _toPlayer.subVectors(plantedTarget, bot.group.position);
        _toPlayer.y = 0;
        const dist = _toPlayer.length();
        if (dist > 3.2) {
          _toPlayer.divideScalar(dist);
          const stepDist = bot.speed * 0.95 * dt;
          bot.group.position.x += _toPlayer.x * stepDist;
          resolveBotHorizontal(bot.group.position, colliders);
          bot.group.position.z += _toPlayer.z * stepDist;
          resolveBotHorizontal(bot.group.position, colliders);

          const moved = Math.hypot(bot.group.position.x - prevX, bot.group.position.z - prevZ);
          if (moved < stepDist * 0.45) {
            bot.stuckTimer += dt;
            if (bot.stuckTimer > 0.95) {
              bot.strafeDir *= -1;
              bot.stuckTimer = 0;
            }
            const tanX = -_toPlayer.z * bot.strafeDir;
            const tanZ = _toPlayer.x * bot.strafeDir;
            bot.group.position.x += tanX * stepDist * 0.95;
            resolveBotHorizontal(bot.group.position, colliders);
            bot.group.position.z += tanZ * stepDist * 0.95;
            resolveBotHorizontal(bot.group.position, colliders);
          } else {
            bot.stuckTimer = Math.max(0, bot.stuckTimer - dt * 0.5);
          }
        }
      } else {
        bot.phase += dt * bot.speed * 0.65;
        const offset = Math.sin(bot.phase) * bot.spawn.patrolRange;
        const maxStep = bot.speed * 1.4 * dt;
        if (bot.spawn.axis === 'x') {
          const targetX = bot.spawn.x + offset;
          const dx = THREE.MathUtils.clamp(targetX - bot.group.position.x, -maxStep, maxStep);
          bot.group.position.x += dx;
          resolveBotHorizontal(bot.group.position, colliders);
          const dz = THREE.MathUtils.clamp(bot.spawn.z - bot.group.position.z, -maxStep * 0.6, maxStep * 0.6);
          bot.group.position.z += dz;
          resolveBotHorizontal(bot.group.position, colliders);
        } else {
          const targetZ = bot.spawn.z + offset;
          const dz = THREE.MathUtils.clamp(targetZ - bot.group.position.z, -maxStep, maxStep);
          bot.group.position.z += dz;
          resolveBotHorizontal(bot.group.position, colliders);
          const dx = THREE.MathUtils.clamp(bot.spawn.x - bot.group.position.x, -maxStep * 0.6, maxStep * 0.6);
          bot.group.position.x += dx;
          resolveBotHorizontal(bot.group.position, colliders);
        }
      }
    }

    // Separate overlapping bots so they never stack inside one another
    for (let j = i + 1; j < bots.length; j++) {
      const other = bots[j];
      if (!other.alive) continue;
      if (Math.abs(bot.group.position.y - other.group.position.y) > 1.4) continue;
      const sx = bot.group.position.x - other.group.position.x;
      const sz = bot.group.position.z - other.group.position.z;
      const dSq = sx * sx + sz * sz;
      const minSep = BOT_RADIUS * 2.05;
      if (dSq > 1e-5 && dSq < minSep * minSep) {
        const d = Math.sqrt(dSq);
        const push = (minSep - d) * 0.5;
        const nx = sx / d;
        const nz = sz / d;
        bot.group.position.x += nx * push;
        bot.group.position.z += nz * push;
        other.group.position.x -= nx * push;
        other.group.position.z -= nz * push;
        resolveBotHorizontal(bot.group.position, colliders);
        resolveBotHorizontal(other.group.position, colliders);
      }
    }

    // Vertical gravity & platform / ramp grounding so bots never float in mid-air
    bot.vy -= BOT_GRAVITY * dt;
    bot.group.position.y += bot.vy * dt;
    const supportY = getBotSupportHeight(
      bot.group.position.x,
      bot.group.position.z,
      bot.group.position.y,
      colliders,
      ramps,
    );
    if (bot.group.position.y <= supportY) {
      bot.group.position.y = supportY;
      bot.vy = 0;
    }

    const vx = (bot.group.position.x - prevX) / Math.max(dt, 0.001);
    const vz = (bot.group.position.z - prevZ) / Math.max(dt, 0.001);
    const speedNow = Math.hypot(vx, vz);

    const strideFreq = bot.phase * 5.2 + performance.now() * 0.003;
    const strideAmp = bot.blindTimer > 0 ? 0.05 : THREE.MathUtils.clamp(speedNow * 0.18, 0.08, 0.52);
    bot.leftLegPivot.rotation.x = Math.sin(strideFreq) * strideAmp;
    bot.rightLegPivot.rotation.x = -Math.sin(strideFreq) * strideAmp;

    // Face player when aware, else face patrol direction
    if (playerAlive && bot.blindTimer <= 0) {
      const targetYaw = Math.atan2(
        playerPos.x - bot.group.position.x,
        playerPos.z - bot.group.position.z,
      );
      bot.group.rotation.y = targetYaw;
    }

    bot.flinchAmount = THREE.MathUtils.damp(bot.flinchAmount, 0, 12, dt);
    bot.upperBodyPivot.rotation.x = bot.blindTimer > 0 ? -0.35 : -bot.flinchAmount * 0.42;

    // Line-of-sight & smoke check for bot shooting
    if (bot.shootCooldown > 0) {
      bot.shootCooldown -= dt;
    } else if (playerAlive && bot.blindTimer <= 0) {
      _botEye.set(bot.group.position.x, bot.group.position.y + 1.55, bot.group.position.z);
      _toPlayer.set(playerPos.x, playerPos.y + 1.35, playerPos.z).sub(_botEye);
      const dist = _toPlayer.length();
      if (dist < 48 && dist > 1.5) {
        _toPlayer.normalize();

        // Check smoke occlusion
        let blockedBySmoke = false;
        for (const sm of smokeClouds) {
          const toSmoke = sm.position.clone().sub(_botEye);
          const proj = toSmoke.dot(_toPlayer);
          if (proj > 0 && proj < dist) {
            const closest = _botEye.clone().addScaledVector(_toPlayer, proj);
            if (closest.distanceTo(sm.position) < sm.radius * 0.9) {
              blockedBySmoke = true;
              break;
            }
          }
        }

        if (!blockedBySmoke) {
          _botRay.set(_botEye, _toPlayer);
          _botRay.near = 0.2;
          _botRay.far = dist;
          const worldHits = _botRay.intersectObjects(worldMeshes, false);
          if (worldHits.length === 0) {
            bot.shootCooldown = 0.85 + Math.random() * 0.9;
            bot.muzzleFlash.visible = true;
            bot.muzzleTimer = 0.06;
            const accuracy = dist < 14 ? 0.52 : dist < 28 ? 0.34 : 0.18;
            const hitPlayer = Math.random() < accuracy;
            const targetPt = new THREE.Vector3(playerPos.x, playerPos.y + 1.35, playerPos.z);
            onBotShoot(bot, _botEye.clone(), targetPt, hitPlayer);
          }
        }
      }
    }
  }
}
