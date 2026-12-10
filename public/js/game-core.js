// ためはめ波ゲーム フェーズ1：基本バトル＆CPU思考コアロジック（3コマンド構成：ためる・ガード・うつ）

export const TOTAL_STAT_POINTS = 10;
export const MAX_STAT_PER_ITEM = 8;
export const MAX_KI = 5.0;

export const ACTIONS = {
  charge: {
    id: 'charge',
    name: 'ためる',
    shortName: 'ため',
    cost: 0,
    type: 'charge',
    basePower: 0,
    guardChipRatio: 0,
    desc: '気をためる'
  },
  guard: {
    id: 'guard',
    name: 'ガード',
    shortName: 'ガード',
    cost: 0,
    type: 'guard',
    basePower: 0,
    guardChipRatio: 0,
    desc: '攻撃を防ぐ'
  },
  shoot: {
    id: 'shoot',
    name: 'うつ',
    shortName: 'うつ！',
    cost: 1,
    type: 'attack',
    tier: 2,
    basePower: 35,
    guardChipRatio: 0.15,
    desc: '消費1 / ためはめ波'
  }
};

export const ACTION_LIST = [
  ACTIONS.charge,
  ACTIONS.guard,
  ACTIONS.shoot
];

export const CPU_PROFILES = {
  easy: {
    id: 'easy',
    label: 'よわい',
    name: '見習いCPU',
    desc: '気まぐれに行動する練習相手',
    stats: { hp: 3, atk: 3, ki: 4 }
  },
  normal: {
    id: 'normal',
    label: 'ふつう',
    name: '修行中CPU',
    desc: 'お互いの気力を見て駆け引きする',
    stats: { hp: 4, atk: 3, ki: 3 }
  },
  hard: {
    id: 'hard',
    label: 'つよい',
    name: '達人CPU',
    desc: '隙を見逃さず的確に攻防する強敵',
    stats: { hp: 3, atk: 4, ki: 3 }
  }
};

function roundKi(val) {
  return Math.round(val * 100) / 100;
}

export function normalizeStats(stats = {}) {
  let hp = Math.max(0, Math.min(MAX_STAT_PER_ITEM, Math.floor(Number(stats.hp) || 0)));
  let atk = Math.max(0, Math.min(MAX_STAT_PER_ITEM, Math.floor(Number(stats.atk) || 0)));
  let ki = Math.max(0, Math.min(MAX_STAT_PER_ITEM, Math.floor(Number(stats.ki) || 0)));

  while (hp + atk + ki > TOTAL_STAT_POINTS) {
    if (ki >= hp && ki >= atk && ki > 0) ki--;
    else if (atk >= hp && atk > 0) atk--;
    else if (hp > 0) hp--;
  }
  return { hp, atk, ki };
}

export function calcDerivedStats(rawStats) {
  const stats = normalizeStats(rawStats);
  const maxHp = 100 + stats.hp * 15;
  const atkMult = +(1 + stats.atk * 0.08).toFixed(2);
  const chargeGain = +(1 + stats.ki * 0.15).toFixed(2);
  return {
    stats,
    maxHp,
    atkMult,
    chargeGain
  };
}

export function createFighterState(id, name, rawStats) {
  const derived = calcDerivedStats(rawStats);
  return {
    id,
    name,
    stats: derived.stats,
    maxHp: derived.maxHp,
    hp: derived.maxHp,
    ki: 0,
    atkMult: derived.atkMult,
    chargeGain: derived.chargeGain,
    lastAction: null
  };
}

export function createBattleState(playerStats, cpuDifficulty = 'normal') {
  const profile = CPU_PROFILES[cpuDifficulty] || CPU_PROFILES.normal;
  let cpuStats = { ...profile.stats };
  if (cpuDifficulty === 'hard') {
    const presets = [
      { hp: 3, atk: 4, ki: 3 },
      { hp: 2, atk: 4, ki: 4 },
      { hp: 4, atk: 4, ki: 2 }
    ];
    cpuStats = presets[Math.floor(Math.random() * presets.length)];
  }

  return {
    turn: 1,
    difficulty: profile.id,
    player: createFighterState('player', 'あなた', playerStats),
    cpu: createFighterState('cpu', profile.name, cpuStats),
    winner: null
  };
}

export function canUseAction(fighter, actionId) {
  const action = ACTIONS[actionId];
  if (!action) return false;
  return fighter.ki + 1e-6 >= action.cost;
}

export function resolveTurn(battle, rawPlayerActionId, rawCpuActionId) {
  const p = battle.player;
  const c = battle.cpu;

  const pActId = canUseAction(p, rawPlayerActionId) ? rawPlayerActionId : 'charge';
  const cActId = canUseAction(c, rawCpuActionId) ? rawCpuActionId : 'charge';

  const pAct = ACTIONS[pActId];
  const cAct = ACTIONS[cActId];

  // 消費気力を先に引く
  if (pAct.cost > 0) p.ki = Math.max(0, roundKi(p.ki - pAct.cost));
  if (cAct.cost > 0) c.ki = Math.max(0, roundKi(c.ki - cAct.cost));

  // ためる気力加算
  let pKiGained = 0;
  let cKiGained = 0;
  if (pAct.type === 'charge') {
    const before = p.ki;
    p.ki = Math.min(MAX_KI, roundKi(p.ki + p.chargeGain));
    pKiGained = roundKi(p.ki - before);
  }
  if (cAct.type === 'charge') {
    const before = c.ki;
    c.ki = Math.min(MAX_KI, roundKi(c.ki + c.chargeGain));
    cKiGained = roundKi(c.ki - before);
  }

  let damageToPlayer = 0;
  let damageToCpu = 0;
  let outcome = 'neutral';
  let summary = '';

  const pPower = pAct.type === 'attack' ? pAct.basePower * p.atkMult : 0;
  const cPower = cAct.type === 'attack' ? cAct.basePower * c.atkMult : 0;

  if (pAct.type === 'attack' && cAct.type === 'attack') {
    const maxPow = Math.max(pPower, cPower);
    const diff = Math.abs(pPower - cPower);

    if (diff <= maxPow * 0.12) {
      outcome = 'clash_draw';
      summary = 'お互いに撃った！相殺！！';
    } else if (pPower > cPower) {
      outcome = 'clash_player';
      damageToCpu = Math.max(6, Math.round(pPower - cPower));
      summary = `火力で押し切った！ ${damageToCpu} ダメージ！`;
    } else {
      outcome = 'clash_cpu';
      damageToPlayer = Math.max(6, Math.round(cPower - pPower));
      summary = `撃ち合いで押し負けた… ${damageToPlayer} ダメージ！`;
    }
  } else if (pAct.type === 'attack' && cAct.type !== 'attack') {
    const raw = Math.round(pPower);
    if (cAct.type === 'guard') {
      damageToCpu = Math.max(2, Math.round(raw * pAct.guardChipRatio));
      outcome = 'cpu_guarded';
      summary = `相手がガード！削りで ${damageToCpu} ダメージ`;
    } else {
      damageToCpu = raw;
      outcome = 'player_hit';
      summary = `ためはめ波が直撃！ ${damageToCpu} ダメージ！！`;
    }
  } else if (cAct.type === 'attack' && pAct.type !== 'attack') {
    const raw = Math.round(cPower);
    if (pAct.type === 'guard') {
      damageToPlayer = Math.max(2, Math.round(raw * cAct.guardChipRatio));
      outcome = 'player_guarded';
      summary = `ガード成功！ダメージを ${damageToPlayer} に抑えた！`;
    } else {
      damageToPlayer = raw;
      outcome = 'cpu_hit';
      summary = `相手の攻撃が直撃… ${damageToPlayer} ダメージ！`;
    }
  } else {
    outcome = 'neutral';
    if (pAct.type === 'charge' && cAct.type === 'charge') {
      summary = 'お互いに気をためた！';
    } else if (pAct.type === 'guard' && cAct.type === 'guard') {
      summary = 'お互いにガードして様子を見た！';
    } else if (pAct.type === 'charge' && cAct.type === 'guard') {
      summary = '相手のガードの隙に気をためた！';
    } else {
      summary = 'ガードしている間に相手に気をためられた！';
    }
  }

  p.hp = Math.max(0, p.hp - damageToPlayer);
  c.hp = Math.max(0, p.hp <= 0 && c.hp <= 0 ? 0 : c.hp - damageToCpu);
  c.hp = Math.max(0, c.hp);

  p.lastAction = pAct.id;
  c.lastAction = cAct.id;

  if (p.hp <= 0 && c.hp <= 0) {
    battle.winner = 'draw';
  } else if (c.hp <= 0) {
    battle.winner = 'player';
  } else if (p.hp <= 0) {
    battle.winner = 'cpu';
  }

  const result = {
    turn: battle.turn,
    playerAction: pAct,
    cpuAction: cAct,
    damageToPlayer,
    damageToCpu,
    pKiGained,
    cKiGained,
    outcome,
    summary,
    winner: battle.winner
  };

  if (!battle.winner) {
    battle.turn += 1;
  }

  return result;
}

function pickWeighted(weightsMap) {
  const entries = Object.entries(weightsMap).filter(([, w]) => w > 0);
  const total = entries.reduce((acc, [, w]) => acc + w, 0);
  if (total <= 0) return 'charge';
  let r = Math.random() * total;
  for (const [key, w] of entries) {
    r -= w;
    if (r <= 0) return key;
  }
  return entries[entries.length - 1][0];
}

export function chooseCpuAction(battle) {
  const cpu = battle.cpu;
  const player = battle.player;
  const diff = battle.difficulty || 'normal';

  const weights = {
    charge: 1.0,
    guard: 0,
    shoot: 0
  };

  const canShoot = cpu.ki + 1e-6 >= 1;
  const playerCanShoot = player.ki + 1e-6 >= 1;

  if (diff === 'easy') {
    weights.charge = cpu.ki >= 3 ? 0.5 : 2.0;
    weights.guard = playerCanShoot ? 1.2 : 0.4;
    if (canShoot) weights.shoot = 2.0;
    return pickWeighted(weights);
  }

  // ふつう・つよい：相手が気1未満なら撃ってこないのでガードしない
  if (!playerCanShoot) {
    weights.guard = 0;
    weights.charge = cpu.ki >= 2.5 ? 0.9 : 2.0;
    if (canShoot) {
      weights.shoot = diff === 'hard' ? 2.6 : 1.9;
    }
  } else {
    weights.charge = cpu.ki < 1 ? 1.5 : 1.1;
    weights.guard = player.ki >= 2 ? 2.0 : 1.5;
    if (canShoot) {
      weights.shoot = 2.2;
    }

    if (diff === 'hard') {
      // とどめ圏内なら積極的に撃つ
      if (canShoot && ACTIONS.shoot.basePower * cpu.atkMult >= player.hp) {
        weights.shoot += 2.2;
      }
      // 相手が前ターン「ためる」なら次ターン撃ってくる読みでガード/相殺寄り
      if (player.lastAction === 'charge') {
        weights.guard += 0.8;
        if (canShoot) weights.shoot += 0.6;
      }
      // 相手が前ターン「ガード」ならためるでアドバンテージを取りやすい
      if (player.lastAction === 'guard' && cpu.ki < 3) {
        weights.charge += 1.0;
      }
    }
  }

  if (cpu.ki >= MAX_KI - 0.1) {
    weights.charge = 0.05;
  }

  return pickWeighted(weights);
}
