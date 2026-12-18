import * as THREE from 'three';
import { BotSpawnConfig, BoxCollider, RampCollider } from './map';
import {
  adaptNeuralBrain,
  BotDifficultyConfig,
  BotDifficultyId,
  BotNeuralBrain,
  createNeuralBrain,
  evaluateNeuralBrain,
  evolveNeuralBrain,
  getBotDifficultyConfig,
} from './botNeuralNet';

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
  baseSpeed: number;
  speed: number;
  spawn: BotSpawnConfig;
  phase: number;
  vy: number;
  strafeDir: number;
  stuckTimer: number;
  flipCooldown: number;
  reactionTimer: number;
  sawPlayerLastFrame: boolean;
  crouchAmount: number;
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
  visorMat: THREE.MeshStandardMaterial;
  alive: boolean;
  brain: BotNeuralBrain;
  lastOutputs: {
    movePush: number;
    strafeIntensity: number;
    shootDrive: number;
    crouchDodge: number;
  };
}

export function createBots(
  scene: THREE.Scene,
  spawns: BotSpawnConfig[],
  difficulty: BotDifficultyId = 'medium',
): {
  bots: TacticalBot[];
  allHitMeshes: THREE.Mesh[];
} {
  const diffCfg = getBotDifficultyConfig(difficulty);
  const bots: TacticalBot[] = [];
  const allHitMeshes: THREE.Mesh[] = [];

  const legMat = new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.78, metalness: 0.1 });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.35, metalness: 0.85 });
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
      color: diffCfg.torsoTint,
      roughness: 0.65,
      metalness: 0.18,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x2f353d,
      roughness: 0.48,
      metalness: 0.42,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: diffCfg.visorColor,
      roughness: 0.15,
      metalness: 0.85,
      emissive: diffCfg.visorEmissive,
      emissiveIntensity: difficulty === 'neuro' ? 0.95 : 0.52,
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

    const baseSpeed = 2.35 + (index % 3) * 0.48;

    bots.push({
      id: index,
      group,
      bodyPivot,
      upperBodyPivot,
      leftLegPivot,
      rightLegPivot,
      muzzleFlash,
      hitMeshes,
      hp: diffCfg.baseHp,
      maxHp: diffCfg.baseHp,
      baseSpeed,
      speed: baseSpeed * diffCfg.speedMult,
      spawn,
      phase: index * 1.1,
      vy: 0,
      strafeDir: index % 2 === 0 ? 1 : -1,
      stuckTimer: 0,
      flipCooldown: 0.4 + index * 0.12,
      reactionTimer: diffCfg.reactionDelay,
      sawPlayerLastFrame: false,
      crouchAmount: 0,
      flashTimer: 0,
      flinchAmount: 0,
      blindTimer: 0,
      shootCooldown: diffCfg.cooldownMin + index * 0.22,
      muzzleTimer: 0,
      dying: false,
      deathTimer: 0,
      deathFallDir: index % 2 === 0 ? 1 : -1,
      torsoMat,
      headMat,
      visorMat,
      alive: true,
      brain: createNeuralBrain(difficulty, index),
      lastOutputs: {
        movePush: 0,
        strafeIntensity: 0,
        shootDrive: 0.5,
        crouchDodge: 0,
      },
    });
  });

  return { bots, allHitMeshes };
}

export function applyDifficultyToBots(bots: TacticalBot[], difficulty: BotDifficultyId) {
  const cfg = getBotDifficultyConfig(difficulty);
  for (let i = 0; i < bots.length; i++) {
    const bot = bots[i];
    bot.maxHp = cfg.baseHp;
    bot.hp = Math.min(bot.hp, cfg.baseHp);
    bot.speed = bot.baseSpeed * cfg.speedMult;
    bot.torsoMat.color.setHex(cfg.torsoTint);
    bot.visorMat.color.setHex(cfg.visorColor);
    bot.visorMat.emissive.setHex(cfg.visorEmissive);
    bot.visorMat.emissiveIntensity = difficulty === 'neuro' ? 0.95 : 0.52;
    bot.brain = createNeuralBrain(difficulty, i);
  }
}

export function recordBotNeuralDamage(
  bot: TacticalBot,
  killed: boolean,
  difficulty: BotDifficultyId,
) {
  const cfg = getBotDifficultyConfig(difficulty);
  adaptNeuralBrain(bot.brain, killed ? -0.95 : -0.35, cfg.learningRate);
}

export function evolveBotsAfterRound(
  bots: TacticalBot[],
  ctWon: boolean,
  difficulty: BotDifficultyId,
): number {
  const cfg = getBotDifficultyConfig(difficulty);
  const reward = ctWon ? 0.55 : -0.45;
  let maxGen = 1;
  for (const bot of bots) {
    adaptNeuralBrain(bot.brain, reward, cfg.learningRate);
    evolveNeuralBrain(bot.brain, cfg.learningRate);
    if (bot.brain.generation > maxGen) maxGen = bot.brain.generation;
  }
  return maxGen;
}

export function resetBotsForRound(bots: TacticalBot[], difficulty: BotDifficultyId = 'medium') {
  const cfg = getBotDifficultyConfig(difficulty);
  for (const bot of bots) {
    bot.alive = true;
    bot.dying = false;
    bot.maxHp = cfg.baseHp;
    bot.hp = cfg.baseHp;
    bot.speed = bot.baseSpeed * cfg.speedMult;
    bot.vy = 0;
    bot.stuckTimer = 0;
    bot.flipCooldown = 0.35 + Math.random() * 0.4;
    bot.reactionTimer = cfg.reactionDelay;
    bot.sawPlayerLastFrame = false;
    bot.crouchAmount = 0;
    bot.blindTimer = 0;
    bot.flashTimer = 0;
    bot.flinchAmount = 0;
    bot.shootCooldown = cfg.cooldownMin + Math.random() * cfg.cooldownSpan;
    bot.muzzleFlash.visible = false;
    bot.group.visible = true;
    bot.group.position.set(bot.spawn.x, bot.spawn.y, bot.spawn.z);
    bot.group.rotation.set(0, 0, 0);
    bot.bodyPivot.rotation.set(0, 0, 0);
    bot.bodyPivot.position.set(0, 0, 0);
    bot.upperBodyPivot.rotation.set(0, 0, 0);
    bot.upperBodyPivot.position.set(0, 0.74, 0);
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
const _toPlayerHoriz = new THREE.Vector3();
const _playerLook = new THREE.Vector3();
const _toBot = new THREE.Vector3();
const _botEye = new THREE.Vector3();
const _botRay = new THREE.Raycaster();
const _smokeVec = new THREE.Vector3();
const _smokeClosest = new THREE.Vector3();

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

function computeCoverProximity(pos: THREE.Vector3, colliders: BoxCollider[]): number {
  let closestDist = 999;
  for (const b of colliders) {
    if (b.walkable && b.maxY < pos.y + 0.5) continue;
    const cx = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
    const cz = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
    const d = Math.hypot(pos.x - cx, pos.z - cz);
    if (d < closestDist) closestDist = d;
  }
  return THREE.MathUtils.clamp(1 - closestDist / 5.5, -1, 1);
}

export function updateBotsCombat(
  bots: TacticalBot[],
  dt: number,
  playerPos: THREE.Vector3,
  playerVel: THREE.Vector3,
  playerYaw: number,
  playerAlive: boolean,
  plantedTarget: THREE.Vector3 | null,
  worldMeshes: THREE.Object3D[],
  colliders: BoxCollider[],
  ramps: RampCollider[],
  smokeClouds: SmokeCloud[],
  difficulty: BotDifficultyId,
  onBotShoot: (
    bot: TacticalBot,
    origin: THREE.Vector3,
    target: THREE.Vector3,
    hitPlayer: boolean,
    damage: number,
  ) => void,
) {
  const diffCfg: BotDifficultyConfig = getBotDifficultyConfig(difficulty);
  const aliveCount = bots.reduce((acc, b) => acc + (b.alive ? 1 : 0), 0);
  const alliesNorm = bots.length > 0 ? (aliveCount / bots.length) * 2 - 1 : 0;

  _playerLook.set(-Math.sin(playerYaw), 0, -Math.cos(playerYaw)).normalize();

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

    bot.flipCooldown = Math.max(0, bot.flipCooldown - dt);

    const prevX = bot.group.position.x;
    const prevZ = bot.group.position.z;

    // 1. Gather sensory inputs for this bot's neural network
    _botEye.set(bot.group.position.x, bot.group.position.y + 1.55 - bot.crouchAmount * 0.28, bot.group.position.z);
    _toPlayer.set(playerPos.x, playerPos.y + 1.35, playerPos.z).sub(_botEye);
    const distToPlayer = _toPlayer.length();

    let hasLOS = false;
    if (playerAlive && bot.blindTimer <= 0 && distToPlayer < 95 && distToPlayer > 1.0) {
      _toPlayer.divideScalar(distToPlayer);
      let blockedBySmoke = false;
      for (const sm of smokeClouds) {
        _smokeVec.subVectors(sm.position, _botEye);
        const proj = _smokeVec.dot(_toPlayer);
        if (proj > 0 && proj < distToPlayer) {
          _smokeClosest.copy(_botEye).addScaledVector(_toPlayer, proj);
          if (_smokeClosest.distanceTo(sm.position) < sm.radius * 0.9) {
            blockedBySmoke = true;
            break;
          }
        }
      }
      if (!blockedBySmoke) {
        _botRay.set(_botEye, _toPlayer);
        _botRay.near = 0.2;
        _botRay.far = distToPlayer;
        const worldHits = _botRay.intersectObjects(worldMeshes, false);
        hasLOS = worldHits.length === 0;
      }
    }

    // Track reaction time when bot first acquires line of sight
    if (hasLOS) {
      if (!bot.sawPlayerLastFrame) {
        bot.reactionTimer = diffCfg.reactionDelay * (0.75 + Math.random() * 0.5);
      } else {
        bot.reactionTimer = Math.max(0, bot.reactionTimer - dt);
      }
    } else {
      bot.reactionTimer = diffCfg.reactionDelay;
    }
    bot.sawPlayerLastFrame = hasLOS;

    // Threat sensor: how directly player is aiming at this bot
    _toBot.set(bot.group.position.x - playerPos.x, 0, bot.group.position.z - playerPos.z);
    const horizDist = Math.max(0.001, _toBot.length());
    _toBot.divideScalar(horizDist);
    const aimDot = _playerLook.dot(_toBot);
    const playerThreat = playerAlive ? THREE.MathUtils.clamp((aimDot - 0.55) / 0.45, -1, 1) : -1;

    bot.phase += dt * (bot.speed * 0.65);

    // 2. Neural Network Forward Pass (8 -> 10 -> 5 MLP)
    const nnOut = evaluateNeuralBrain(bot.brain, {
      distNorm: THREE.MathUtils.clamp(1 - (distToPlayer / 48) * 2, -1, 1),
      hasLOS: hasLOS ? 1 : -1,
      hpNorm: (bot.hp / Math.max(1, bot.maxHp)) * 2 - 1,
      bombPlanted: plantedTarget ? 1 : -1,
      alliesNorm,
      playerThreat,
      coverNear: computeCoverProximity(bot.group.position, colliders),
      tempo: Math.sin(bot.phase * 1.45),
    });

    bot.lastOutputs.movePush = nnOut.movePush;
    bot.lastOutputs.strafeIntensity = nnOut.strafeIntensity;
    bot.lastOutputs.shootDrive = nnOut.shootDrive;
    bot.lastOutputs.crouchDodge = nnOut.crouchDodge;

    // Neural crouch dodge under threat or fire
    const wantCrouch =
      hasLOS && nnOut.crouchDodge > 0.62 && (playerThreat > 0.25 || bot.flinchAmount > 0.15)
        ? diffCfg.crouchChance
        : 0;
    bot.crouchAmount = THREE.MathUtils.damp(bot.crouchAmount, wantCrouch, 10, dt);

    // Neural strafe flip (jiggle peek / dodge)
    if (hasLOS && bot.flipCooldown <= 0 && nnOut.strafeFlip > 0.68) {
      bot.strafeDir *= -1;
      bot.flipCooldown = Math.max(0.32, 1.35 - diffCfg.dodgeMult * 0.55 + Math.random() * 0.45);
    }

    // 3. Movement driven by neural outputs
    if (bot.blindTimer <= 0) {
      if (plantedTarget) {
        // Rush planted C4 site with neural lateral evasion if under fire
        _toPlayerHoriz.subVectors(plantedTarget, bot.group.position);
        _toPlayerHoriz.y = 0;
        const dist = _toPlayerHoriz.length();
        if (dist > 3.2) {
          _toPlayerHoriz.divideScalar(dist);
          const stepDist = bot.speed * (0.9 + Math.max(0, nnOut.movePush) * 0.22) * dt;
          bot.group.position.x += _toPlayerHoriz.x * stepDist;
          resolveBotHorizontal(bot.group.position, colliders);
          bot.group.position.z += _toPlayerHoriz.z * stepDist;
          resolveBotHorizontal(bot.group.position, colliders);

          const moved = Math.hypot(bot.group.position.x - prevX, bot.group.position.z - prevZ);
          if (moved < stepDist * 0.45) {
            bot.stuckTimer += dt;
            if (bot.stuckTimer > 0.9) {
              bot.strafeDir *= -1;
              bot.stuckTimer = 0;
            }
            const tanX = -_toPlayerHoriz.z * bot.strafeDir;
            const tanZ = _toPlayerHoriz.x * bot.strafeDir;
            bot.group.position.x += tanX * stepDist * 0.95;
            resolveBotHorizontal(bot.group.position, colliders);
            bot.group.position.z += tanZ * stepDist * 0.95;
            resolveBotHorizontal(bot.group.position, colliders);
          } else {
            bot.stuckTimer = Math.max(0, bot.stuckTimer - dt * 0.5);
          }
        }
      } else if (hasLOS && playerAlive) {
        // Active neural combat positioning: push / hold / retreat + sidestep dodge
        _toPlayerHoriz.set(playerPos.x - bot.group.position.x, 0, playerPos.z - bot.group.position.z);
        const hLen = Math.max(0.001, _toPlayerHoriz.length());
        _toPlayerHoriz.divideScalar(hLen);
        const tanX = -_toPlayerHoriz.z * bot.strafeDir;
        const tanZ = _toPlayerHoriz.x * bot.strafeDir;

        const desiredPush =
          hLen < 12 && nnOut.movePush > 0
            ? -0.25
            : hLen > 52 && nnOut.movePush < 0
              ? 0.35
              : nnOut.movePush;
        const strafeMag = Math.abs(nnOut.strafeIntensity) * diffCfg.dodgeMult * (1 - bot.crouchAmount * 0.35);
        const moveScale = bot.speed * dt;

        bot.group.position.x += (_toPlayerHoriz.x * desiredPush * 0.72 + tanX * strafeMag) * moveScale;
        resolveBotHorizontal(bot.group.position, colliders);
        bot.group.position.z += (_toPlayerHoriz.z * desiredPush * 0.72 + tanZ * strafeMag) * moveScale;
        resolveBotHorizontal(bot.group.position, colliders);

        const moved = Math.hypot(bot.group.position.x - prevX, bot.group.position.z - prevZ);
        if (moved < moveScale * 0.25 && bot.flipCooldown <= 0.15) {
          bot.strafeDir *= -1;
          bot.flipCooldown = 0.55;
        }
      } else {
        // Tactical patrol modulated by neural tempo & flank push
        const offset = Math.sin(bot.phase) * bot.spawn.patrolRange;
        const maxStep = bot.speed * 1.25 * dt;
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

    // Face player when aware
    if (playerAlive && bot.blindTimer <= 0) {
      const targetYaw = Math.atan2(
        playerPos.x - bot.group.position.x,
        playerPos.z - bot.group.position.z,
      );
      bot.group.rotation.y = targetYaw;
    }

    bot.flinchAmount = THREE.MathUtils.damp(bot.flinchAmount, 0, 12, dt);
    bot.upperBodyPivot.position.y = 0.74 - bot.crouchAmount * 0.24;
    bot.upperBodyPivot.rotation.x = bot.blindTimer > 0 ? -0.35 : -bot.flinchAmount * 0.42 + bot.crouchAmount * 0.08;

    // 4. Neural Shooting decision
    if (bot.shootCooldown > 0) {
      bot.shootCooldown -= dt;
    } else if (hasLOS && playerAlive && bot.blindTimer <= 0 && bot.reactionTimer <= 0 && nnOut.shootDrive > 0.28) {
      const driveBoost = 0.85 + (1 - nnOut.shootDrive) * 0.35;
      bot.shootCooldown = (diffCfg.cooldownMin + Math.random() * diffCfg.cooldownSpan) * driveBoost;
      bot.muzzleFlash.visible = true;
      bot.muzzleTimer = 0.06;

      const baseAcc =
        distToPlayer < 20
          ? diffCfg.accuracyClose
          : distToPlayer < 48
            ? diffCfg.accuracyMid
            : diffCfg.accuracyFar;
      const neuralAcc = Math.min(0.92, baseAcc * (0.86 + nnOut.shootDrive * 0.28) * (1 + bot.crouchAmount * 0.08));
      const hitPlayer = Math.random() < neuralAcc;

      // Higher-tier neural bots apply velocity lead prediction when aiming
      const leadT = Math.min(0.32, distToPlayer / 160) * diffCfg.leadFactor;
      const targetPt = new THREE.Vector3(
        playerPos.x + playerVel.x * leadT,
        playerPos.y + 1.35 + playerVel.y * leadT * 0.35,
        playerPos.z + playerVel.z * leadT,
      );
      const dmg = diffCfg.damageMin + Math.floor(Math.random() * diffCfg.damageSpan);

      // Online learning: reward bot's network for landing shots
      if (hitPlayer) {
        adaptNeuralBrain(bot.brain, 0.25, diffCfg.learningRate);
      }

      onBotShoot(bot, _botEye.clone(), targetPt, hitPlayer, dmg);
    }
  }
}
