export type BotDifficultyId = 'easy' | 'medium' | 'hard' | 'neuro';

export interface BotDifficultyConfig {
  id: BotDifficultyId;
  label: string;
  shortLabel: string;
  modelTag: string;
  description: string;
  speedMult: number;
  baseHp: number;
  cooldownMin: number;
  cooldownSpan: number;
  accuracyClose: number;
  accuracyMid: number;
  accuracyFar: number;
  damageMin: number;
  damageSpan: number;
  leadFactor: number;
  dodgeMult: number;
  crouchChance: number;
  learningRate: number;
  reactionDelay: number;
  visorColor: number;
  visorEmissive: number;
  torsoTint: number;
  accentClass: string;
  borderActiveClass: string;
  badgeClass: string;
}

export const BOT_DIFFICULTIES: BotDifficultyConfig[] = [
  {
    id: 'easy',
    label: 'Легкий',
    shortLabel: 'Нейро-I',
    modelTag: 'MLP 8→10→5 · v1',
    description: 'Повільна реакція, базові ухилення та широке розсіювання пострілів.',
    speedMult: 0.82,
    baseHp: 85,
    cooldownMin: 1.55,
    cooldownSpan: 1.15,
    accuracyClose: 0.28,
    accuracyMid: 0.16,
    accuracyFar: 0.08,
    damageMin: 8,
    damageSpan: 5,
    leadFactor: 0.0,
    dodgeMult: 0.35,
    crouchChance: 0.15,
    learningRate: 0.015,
    reactionDelay: 0.65,
    visorColor: 0x4ade80,
    visorEmissive: 0x15803d,
    torsoTint: 0x2d4a3d,
    accentClass: 'text-emerald-400',
    borderActiveClass: 'border-emerald-400 bg-emerald-500/10',
    badgeClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35',
  },
  {
    id: 'medium',
    label: 'Середній',
    shortLabel: 'Нейро-II',
    modelTag: 'MLP 8→10→5 · v2',
    description: 'Збалансована тактична мережа: активні стрейфи та стабільна стрільба.',
    speedMult: 1.0,
    baseHp: 100,
    cooldownMin: 0.95,
    cooldownSpan: 0.78,
    accuracyClose: 0.48,
    accuracyMid: 0.32,
    accuracyFar: 0.16,
    damageMin: 13,
    damageSpan: 7,
    leadFactor: 0.25,
    dodgeMult: 0.85,
    crouchChance: 0.35,
    learningRate: 0.03,
    reactionDelay: 0.38,
    visorColor: 0x38bdf8,
    visorEmissive: 0x0369a1,
    torsoTint: 0x2b4560,
    accentClass: 'text-sky-400',
    borderActiveClass: 'border-sky-400 bg-sky-500/10',
    badgeClass: 'text-sky-300 bg-sky-500/15 border-sky-500/35',
  },
  {
    id: 'hard',
    label: 'Складний',
    shortLabel: 'Нейро-III',
    modelTag: 'MLP 8→10→5 · v3',
    description: 'Швидке навчання, агресивний фланкінг та присідання під вогнем.',
    speedMult: 1.24,
    baseHp: 115,
    cooldownMin: 0.62,
    cooldownSpan: 0.52,
    accuracyClose: 0.66,
    accuracyMid: 0.47,
    accuracyFar: 0.28,
    damageMin: 17,
    damageSpan: 9,
    leadFactor: 0.55,
    dodgeMult: 1.25,
    crouchChance: 0.55,
    learningRate: 0.055,
    reactionDelay: 0.22,
    visorColor: 0xf59e0b,
    visorEmissive: 0xb45309,
    torsoTint: 0x4f3e2a,
    accentClass: 'text-amber-400',
    borderActiveClass: 'border-amber-400 bg-amber-500/10',
    badgeClass: 'text-amber-300 bg-amber-500/15 border-amber-500/35',
  },
  {
    id: 'neuro',
    label: 'Нейро-ПРО',
    shortLabel: 'Нейро-IV',
    modelTag: 'MLP 8→10→5 · Apex',
    description: 'Самоадаптивна нейромережа з упередженням руху, джигл-піками та тиском.',
    speedMult: 1.44,
    baseHp: 130,
    cooldownMin: 0.42,
    cooldownSpan: 0.34,
    accuracyClose: 0.80,
    accuracyMid: 0.62,
    accuracyFar: 0.42,
    damageMin: 21,
    damageSpan: 11,
    leadFactor: 0.85,
    dodgeMult: 1.55,
    crouchChance: 0.72,
    learningRate: 0.085,
    reactionDelay: 0.12,
    visorColor: 0xf43f5e,
    visorEmissive: 0xbe123c,
    torsoTint: 0x4a2433,
    accentClass: 'text-rose-400',
    borderActiveClass: 'border-rose-400 bg-rose-500/10',
    badgeClass: 'text-rose-300 bg-rose-500/15 border-rose-500/35',
  },
];

export function getBotDifficultyConfig(id: BotDifficultyId): BotDifficultyConfig {
  return BOT_DIFFICULTIES.find((d) => d.id === id) ?? BOT_DIFFICULTIES[1];
}

export const NN_INPUTS = 8;
export const NN_HIDDEN = 10;
export const NN_OUTPUTS = 5;

export interface NeuralInputs {
  distNorm: number; // -1 far .. +1 close
  hasLOS: number; // -1 blocked .. +1 clear
  hpNorm: number; // -1 low .. +1 full
  bombPlanted: number; // -1 no .. +1 yes
  alliesNorm: number; // -1 alone .. +1 full squad
  playerThreat: number; // -1 safe .. +1 player aiming at bot
  coverNear: number; // -1 open .. +1 near wall/crate
  tempo: number; // -1 .. +1 oscillator
}

export interface NeuralOutputs {
  movePush: number; // -1 retreat .. +1 advance
  strafeIntensity: number; // -1 .. +1 sidestep strength
  strafeFlip: number; // 0 .. 1 flip strafe probability drive
  shootDrive: number; // 0 .. 1 firing aggression
  crouchDodge: number; // 0 .. 1 crouch dodge drive
}

export interface BotNeuralBrain {
  wIH: Float32Array; // NN_INPUTS * NN_HIDDEN
  bH: Float32Array; // NN_HIDDEN
  wHO: Float32Array; // NN_HIDDEN * NN_OUTPUTS
  bO: Float32Array; // NN_OUTPUTS
  lastIn: Float32Array;
  lastH: Float32Array;
  lastOut: Float32Array;
  generation: number;
  lastFitness: number;
}

function deterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function sigmoid(x: number): number {
  if (x > 12) return 1;
  if (x < -12) return 0;
  return 1 / (1 + Math.exp(-x));
}

export function createNeuralBrain(difficulty: BotDifficultyId, botIndex: number): BotNeuralBrain {
  const seedBase =
    difficulty === 'easy' ? 101 : difficulty === 'medium' ? 202 : difficulty === 'hard' ? 303 : 404;
  const rnd = deterministicRand(seedBase * 97 + botIndex * 31);

  const wIH = new Float32Array(NN_INPUTS * NN_HIDDEN);
  const bH = new Float32Array(NN_HIDDEN);
  const wHO = new Float32Array(NN_HIDDEN * NN_OUTPUTS);
  const bO = new Float32Array(NN_OUTPUTS);

  const noiseScale =
    difficulty === 'easy' ? 0.55 : difficulty === 'medium' ? 0.35 : difficulty === 'hard' ? 0.24 : 0.18;

  for (let i = 0; i < wIH.length; i++) {
    wIH[i] = (rnd() * 2 - 1) * noiseScale;
  }
  for (let i = 0; i < wHO.length; i++) {
    wHO[i] = (rnd() * 2 - 1) * noiseScale;
  }
  for (let i = 0; i < bH.length; i++) {
    bH[i] = (rnd() * 2 - 1) * 0.18;
  }

  // Domain-structured synaptic priors so every tier exhibits coherent tactical instincts immediately
  // Input indices: 0=distNorm, 1=hasLOS, 2=hpNorm, 3=bombPlanted, 4=alliesNorm, 5=playerThreat, 6=coverNear, 7=tempo
  // Hidden neuron roles: 0=engage, 1=evade, 2=flank, 3=bombRush, 4=peekTempo, 5=lowHpRetreat, 6=pressure, 7=crouchReact
  const gain = difficulty === 'easy' ? 0.45 : difficulty === 'medium' ? 0.78 : difficulty === 'hard' ? 1.05 : 1.32;

  // h0: close + LOS + healthy => engage
  wIH[0 * NN_HIDDEN + 0] += 0.9 * gain;
  wIH[1 * NN_HIDDEN + 0] += 1.2 * gain;
  wIH[2 * NN_HIDDEN + 0] += 0.5 * gain;

  // h1: player aiming at bot + LOS => evade / strafe
  wIH[1 * NN_HIDDEN + 1] += 0.8 * gain;
  wIH[5 * NN_HIDDEN + 1] += 1.45 * gain;
  wIH[6 * NN_HIDDEN + 1] -= 0.4 * gain;

  // h2: far/mid + healthy + allies => flank/push
  wIH[0 * NN_HIDDEN + 2] -= 0.5 * gain;
  wIH[2 * NN_HIDDEN + 2] += 0.75 * gain;
  wIH[4 * NN_HIDDEN + 2] += 0.6 * gain;

  // h3: bomb planted => hard push
  wIH[3 * NN_HIDDEN + 3] += 1.8 * gain;

  // h4: tempo rhythm => jiggle peek / strafe flip
  wIH[7 * NN_HIDDEN + 4] += 1.25 * gain;
  wIH[1 * NN_HIDDEN + 4] += 0.5 * gain;

  // h5: low hp + LOS + threat => retreat / crouch
  wIH[2 * NN_HIDDEN + 5] -= 1.2 * gain;
  wIH[5 * NN_HIDDEN + 5] += 0.9 * gain;
  wIH[1 * NN_HIDDEN + 5] += 0.55 * gain;

  // h6: high tier aggression drive
  wIH[1 * NN_HIDDEN + 6] += 1.0 * gain;
  wIH[0 * NN_HIDDEN + 6] += 0.45 * gain;
  wIH[3 * NN_HIDDEN + 6] += 0.6 * gain;

  // h7: threat + close => crouch dodge
  wIH[5 * NN_HIDDEN + 7] += 1.15 * gain;
  wIH[0 * NN_HIDDEN + 7] += 0.55 * gain;
  wIH[1 * NN_HIDDEN + 7] += 0.75 * gain;

  // Hidden -> Output mappings
  // Output indices: 0=movePush, 1=strafeIntensity, 2=strafeFlip, 3=shootDrive, 4=crouchDodge
  wHO[0 * NN_OUTPUTS + 0] += 0.55 * gain; // engage -> push
  wHO[2 * NN_OUTPUTS + 0] += 0.85 * gain; // flank -> push
  wHO[3 * NN_OUTPUTS + 0] += 1.65 * gain; // bomb -> push hard
  wHO[5 * NN_OUTPUTS + 0] -= 0.95 * gain; // low hp -> retreat

  wHO[1 * NN_OUTPUTS + 1] += 1.25 * gain; // evade -> strafe
  wHO[0 * NN_OUTPUTS + 1] += 0.45 * gain; // engage -> strafe
  wHO[4 * NN_OUTPUTS + 1] += 0.75 * gain; // tempo -> strafe

  wHO[4 * NN_OUTPUTS + 2] += 1.15 * gain; // tempo -> flip
  wHO[1 * NN_OUTPUTS + 2] += 0.85 * gain; // evade -> flip
  bO[2] = difficulty === 'easy' ? -1.4 : difficulty === 'medium' ? -0.9 : difficulty === 'hard' ? -0.45 : -0.15;

  wHO[0 * NN_OUTPUTS + 3] += 1.15 * gain; // engage -> shoot
  wHO[6 * NN_OUTPUTS + 3] += 0.95 * gain; // pressure -> shoot
  bO[3] = difficulty === 'easy' ? -0.55 : difficulty === 'medium' ? -0.1 : difficulty === 'hard' ? 0.35 : 0.7;

  wHO[7 * NN_OUTPUTS + 4] += 1.25 * gain; // threat -> crouch dodge
  wHO[5 * NN_OUTPUTS + 4] += 0.75 * gain; // low hp -> crouch dodge
  bO[4] = difficulty === 'easy' ? -1.2 : difficulty === 'medium' ? -0.7 : difficulty === 'hard' ? -0.25 : 0.05;

  return {
    wIH,
    bH,
    wHO,
    bO,
    lastIn: new Float32Array(NN_INPUTS),
    lastH: new Float32Array(NN_HIDDEN),
    lastOut: new Float32Array(NN_OUTPUTS),
    generation: 1,
    lastFitness: 0,
  };
}

export function evaluateNeuralBrain(brain: BotNeuralBrain, inp: NeuralInputs): NeuralOutputs {
  const x = brain.lastIn;
  x[0] = inp.distNorm;
  x[1] = inp.hasLOS;
  x[2] = inp.hpNorm;
  x[3] = inp.bombPlanted;
  x[4] = inp.alliesNorm;
  x[5] = inp.playerThreat;
  x[6] = inp.coverNear;
  x[7] = inp.tempo;

  const h = brain.lastH;
  for (let j = 0; j < NN_HIDDEN; j++) {
    let sum = brain.bH[j];
    for (let i = 0; i < NN_INPUTS; i++) {
      sum += x[i] * brain.wIH[i * NN_HIDDEN + j];
    }
    h[j] = Math.tanh(sum);
  }

  const o = brain.lastOut;
  for (let k = 0; k < NN_OUTPUTS; k++) {
    let sum = brain.bO[k];
    for (let j = 0; j < NN_HIDDEN; j++) {
      sum += h[j] * brain.wHO[j * NN_OUTPUTS + k];
    }
    if (k <= 1) {
      o[k] = Math.tanh(sum);
    } else {
      o[k] = sigmoid(sum);
    }
  }

  return {
    movePush: o[0],
    strafeIntensity: o[1],
    strafeFlip: o[2],
    shootDrive: o[3],
    crouchDodge: o[4],
  };
}

/**
 * Lightweight online Hebbian / reward-modulated plasticity step so neural bots
 * actively adapt their evasion and shooting weights during the match.
 */
export function adaptNeuralBrain(
  brain: BotNeuralBrain,
  reward: number, // positive = hit player / won round; negative = took damage / died
  learningRate: number,
) {
  const lr = learningRate * Math.max(-1, Math.min(1, reward));
  if (Math.abs(lr) < 1e-4) return;
  brain.lastFitness += reward;

  for (let j = 0; j < NN_HIDDEN; j++) {
    const hj = brain.lastH[j];
    for (let k = 0; k < NN_OUTPUTS; k++) {
      const ok = brain.lastOut[k];
      const centered = k <= 1 ? ok : ok * 2 - 1;
      const idx = j * NN_OUTPUTS + k;
      brain.wHO[idx] = Math.max(-2.6, Math.min(2.6, brain.wHO[idx] + lr * hj * centered));
    }
    for (let i = 0; i < NN_INPUTS; i++) {
      const xi = brain.lastIn[i];
      const idx = i * NN_HIDDEN + j;
      brain.wIH[idx] = Math.max(-2.6, Math.min(2.6, brain.wIH[idx] + lr * 0.45 * xi * hj));
    }
  }
}

export function evolveNeuralBrain(brain: BotNeuralBrain, learningRate: number) {
  brain.generation += 1;
  const jitter = Math.max(0.01, learningRate * 0.45);
  for (let i = 0; i < brain.wIH.length; i++) {
    brain.wIH[i] = Math.max(-2.6, Math.min(2.6, brain.wIH[i] + (Math.random() * 2 - 1) * jitter));
  }
  for (let i = 0; i < brain.wHO.length; i++) {
    brain.wHO[i] = Math.max(-2.6, Math.min(2.6, brain.wHO[i] + (Math.random() * 2 - 1) * jitter));
  }
}
