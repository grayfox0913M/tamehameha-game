import {
  TOTAL_STAT_POINTS,
  MAX_STAT_PER_ITEM,
  ACTIONS,
  calcDerivedStats,
  createBattleState,
  canUseAction,
  chooseCpuAction,
  resolveTurn
} from './game-core.js';
import { FighterView } from './fighter-view.js';
import { sound } from './sound.js';

// 均等な4拍子リズム（パン・パン・ACT・効果処理 がすべて同じテンポ）
const BEAT_MS = 560;
const TIMING = {
  pan1: BEAT_MS,
  pan2: BEAT_MS,
  act: BEAT_MS,
  resolve: BEAT_MS
};

const PRESETS = {
  balance: { hp: 4, atk: 3, ki: 3 },
  power: { hp: 2, atk: 6, ki: 2 },
  speed: { hp: 3, atk: 2, ki: 5 },
  tank: { hp: 6, atk: 2, ki: 2 }
};

// 状態
let playerStats = loadSavedStats();
let selectedDiff = 'normal';
let battle = null;
let queuedAction = 'charge';
let canInputNow = false;
let loopSessionId = 0;

// DOM要素
const screenHome = document.getElementById('screen-home');
const screenBattle = document.getElementById('screen-battle');

const pointsLeftEl = document.getElementById('points-left');
const valHpEl = document.getElementById('val-hp');
const valAtkEl = document.getElementById('val-atk');
const valKiEl = document.getElementById('val-ki');
const previewHpEl = document.getElementById('preview-hp');
const previewAtkEl = document.getElementById('preview-atk');
const previewKiEl = document.getElementById('preview-ki');

const turnNumEl = document.getElementById('turn-num');
const btnMute = document.getElementById('btn-mute');
const battleMsgEl = document.getElementById('battle-message');
const queuedBadgeEl = document.getElementById('queued-badge');
const commandDeckEl = document.getElementById('command-deck');

const cpuNameEl = document.getElementById('cpu-name');
const cpuHpTextEl = document.getElementById('cpu-hp-text');
const cpuMaxHpTextEl = document.getElementById('cpu-maxhp-text');
const cpuHpBarEl = document.getElementById('cpu-hp-bar');
const cpuKiTextEl = document.getElementById('cpu-ki-text');
const cpuKiPipsEl = document.getElementById('cpu-ki-pips');

const playerHpTextEl = document.getElementById('player-hp-text');
const playerMaxHpTextEl = document.getElementById('player-maxhp-text');
const playerHpBarEl = document.getElementById('player-hp-bar');
const playerKiTextEl = document.getElementById('player-ki-text');
const playerKiPipsEl = document.getElementById('player-ki-pips');

const beamPlayerEl = document.getElementById('beam-player');
const beamCpuEl = document.getElementById('beam-cpu');
const clashBurstEl = document.getElementById('clash-burst');

const resultOverlayEl = document.getElementById('result-overlay');
const resultTitleEl = document.getElementById('result-title');
const resultDetailEl = document.getElementById('result-detail');

const playerView = new FighterView(document.getElementById('player-fighter-mount'), 'player');
const cpuView = new FighterView(document.getElementById('cpu-fighter-mount'), 'cpu');

function loadSavedStats() {
  try {
    const raw = JSON.parse(localStorage.getItem('tamegame_stats_v1') || 'null');
    if (raw && typeof raw === 'object') {
      return calcDerivedStats(raw).stats;
    }
  } catch {
    // ignore
  }
  return { ...PRESETS.balance };
}

function saveStats() {
  localStorage.setItem('tamegame_stats_v1', JSON.stringify(playerStats));
}

function initKiPips(container) {
  container.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const orb = document.createElement('div');
    orb.className = 'ki-orb';
    const fill = document.createElement('div');
    fill.className = 'ki-orb-fill';
    fill.style.height = '0%';
    orb.appendChild(fill);
    container.appendChild(orb);
  }
}

function updateKiPips(container, kiValue) {
  const orbs = container.querySelectorAll('.ki-orb');
  orbs.forEach((orb, idx) => {
    const fill = orb.querySelector('.ki-orb-fill');
    const segAmount = Math.max(0, Math.min(1, kiValue - idx));
    fill.style.height = `${Math.round(segAmount * 100)}%`;
    orb.classList.toggle('is-full', segAmount >= 0.99);
  });
}

function renderHomeStats() {
  const used = playerStats.hp + playerStats.atk + playerStats.ki;
  const left = TOTAL_STAT_POINTS - used;
  const derived = calcDerivedStats(playerStats);

  pointsLeftEl.textContent = String(left);
  valHpEl.textContent = String(playerStats.hp);
  valAtkEl.textContent = String(playerStats.atk);
  valKiEl.textContent = String(playerStats.ki);

  previewHpEl.textContent = `最大HP ${derived.maxHp}`;
  previewAtkEl.textContent = `威力 ×${derived.atkMult.toFixed(2)}`;
  previewKiEl.textContent = `1回ため +${derived.chargeGain.toFixed(2)}`;

  document.querySelectorAll('.step-btn').forEach((btn) => {
    const stat = btn.dataset.stat;
    const delta = Number(btn.dataset.delta);
    if (delta < 0) {
      btn.disabled = playerStats[stat] <= 0;
    } else {
      btn.disabled = left <= 0 || playerStats[stat] >= MAX_STAT_PER_ITEM;
    }
  });
}

function syncMuteButton() {
  btnMute.textContent = sound.muted ? 'おと OFF' : 'おと ON';
}

function showScreen(target) {
  screenHome.classList.toggle('active', target === 'home');
  screenBattle.classList.toggle('active', target === 'battle');
}

function setBeatDot(activeIdx) {
  document.querySelectorAll('#beat-steps .beat-dot').forEach((el, idx) => {
    el.classList.toggle('active', idx === activeIdx);
  });
}

function updateCommandButtons() {
  if (!battle) return;
  const p = battle.player;

  document.getElementById('pow-shoot').textContent = `威力 ${Math.round(ACTIONS.shoot.basePower * p.atkMult)}`;
  document.getElementById('sub-charge').textContent = `気 +${p.chargeGain.toFixed(2)}`;

  document.querySelectorAll('.cmd-btn').forEach((btn) => {
    const actId = btn.dataset.action;
    const usable = canUseAction(p, actId);
    btn.disabled = !usable;
    btn.classList.toggle('selected', queuedAction === actId);
  });

  queuedBadgeEl.textContent = ACTIONS[queuedAction].name;
  commandDeckEl.classList.toggle('locked', !canInputNow);
}

function updateHud() {
  if (!battle) return;
  const { player, cpu } = battle;

  turnNumEl.textContent = String(battle.turn);
  cpuNameEl.textContent = cpu.name;

  cpuHpTextEl.textContent = String(cpu.hp);
  cpuMaxHpTextEl.textContent = String(cpu.maxHp);
  cpuHpBarEl.style.width = `${Math.max(0, (cpu.hp / cpu.maxHp) * 100)}%`;
  cpuKiTextEl.textContent = cpu.ki.toFixed(1);
  updateKiPips(cpuKiPipsEl, cpu.ki);
  cpuView.updateKiAura(cpu.ki);

  playerHpTextEl.textContent = String(player.hp);
  playerMaxHpTextEl.textContent = String(player.maxHp);
  playerHpBarEl.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
  playerKiTextEl.textContent = player.ki.toFixed(1);
  updateKiPips(playerKiPipsEl, player.ki);
  playerView.updateKiAura(player.ki);

  updateCommandButtons();
}

function selectAction(actionId) {
  if (!battle || !canInputNow) return;
  if (!canUseAction(battle.player, actionId)) return;
  queuedAction = actionId;
  sound.playSelect();
  updateCommandButtons();
}

function resetBeamFx() {
  beamPlayerEl.className = 'beam-col beam-player';
  beamCpuEl.className = 'beam-col beam-cpu';
  clashBurstEl.className = 'clash-burst';
  void beamPlayerEl.offsetWidth;
}

function playOutcomeVisuals(res) {
  resetBeamFx();

  const pAct = res.playerAction;
  const cAct = res.cpuAction;

  const pCleanHit = res.outcome === 'cpu_hit' || res.outcome === 'clash_player';
  const cCleanHit = res.outcome === 'player_hit' || res.outcome === 'clash_cpu';

  playerView.playAction(pAct, res.outcome === 'cpu_hit');
  cpuView.playAction(cAct, res.outcome === 'player_hit');

  // 頭上アクションポップアップ
  playerView.showPopup(pAct.shortName, pAct.type === 'attack' ? 'attack' : 'info');
  cpuView.showPopup(cAct.shortName, cAct.type === 'attack' ? 'attack' : 'info');

  // ビーム＆効果音
  if (pAct.type === 'attack' && cAct.type === 'attack') {
    if (res.outcome === 'clash_draw') {
      beamPlayerEl.classList.add('fire-half', `tier-${pAct.tier}`);
      beamCpuEl.classList.add('fire-half', `tier-${cAct.tier}`);
      clashBurstEl.classList.add('boom');
      sound.playClash();
    } else if (res.outcome === 'clash_player') {
      beamPlayerEl.classList.add('fire-full', `tier-${pAct.tier}`);
      beamCpuEl.classList.add('fire-half', `tier-${cAct.tier}`);
      clashBurstEl.classList.add('boom');
      sound.playBeam(pAct.tier);
      cpuView.triggerHitShake();
      setTimeout(() => cpuView.showPopup(`-${res.damageToCpu}`, 'damage'), 120);
    } else {
      beamCpuEl.classList.add('fire-full', `tier-${cAct.tier}`);
      beamPlayerEl.classList.add('fire-half', `tier-${pAct.tier}`);
      clashBurstEl.classList.add('boom');
      sound.playBeam(cAct.tier);
      playerView.triggerHitShake();
      setTimeout(() => playerView.showPopup(`-${res.damageToPlayer}`, 'damage'), 120);
    }
  } else if (pAct.type === 'attack') {
    beamPlayerEl.classList.add('fire-full', `tier-${pAct.tier}`);
    sound.playBeam(pAct.tier);
    if (res.outcome === 'cpu_guarded') {
      sound.playGuard(true);
      setTimeout(() => cpuView.showPopup(`ガード -${res.damageToCpu}`, 'info'), 120);
    } else if (cCleanHit) {
      cpuView.triggerHitShake();
      setTimeout(() => cpuView.showPopup(`-${res.damageToCpu}`, 'damage'), 120);
    }
  } else if (cAct.type === 'attack') {
    beamCpuEl.classList.add('fire-full', `tier-${cAct.tier}`);
    sound.playBeam(cAct.tier);
    if (res.outcome === 'player_guarded') {
      sound.playGuard(true);
      setTimeout(() => playerView.showPopup(`ガード -${res.damageToPlayer}`, 'info'), 120);
    } else if (pCleanHit) {
      playerView.triggerHitShake();
      setTimeout(() => playerView.showPopup(`-${res.damageToPlayer}`, 'damage'), 120);
    }
  } else if (pAct.type === 'charge' || cAct.type === 'charge') {
    sound.playCharge();
  } else {
    sound.playGuard(false);
  }
}

function waitMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runRhythmBattleLoop(sessionId) {
  battleMsgEl.textContent = '構え…！リズムに合わせてコマンド選択！';
  setBeatDot(-1);
  playerView.playBeat('idle');
  cpuView.playBeat('idle');
  await waitMs(750);

  while (sessionId === loopSessionId && battle && !battle.winner) {
    // 各ターン開始時：パン・パン・ACTの間いつでも入力可能（初期選択は「ためる」）
    queuedAction = 'charge';
    canInputNow = true;
    updateHud();

    // Beat 1: パン
    setBeatDot(0);
    battleMsgEl.textContent = 'パン！ （コマンド入力OK）';
    playerView.playBeat('pan1');
    cpuView.playBeat('pan1');
    sound.playClap(false);
    await waitMs(TIMING.pan1);
    if (sessionId !== loopSessionId) return;

    // Beat 2: パン
    setBeatDot(1);
    battleMsgEl.textContent = 'パン・パン！ （いつでも変更OK）';
    playerView.playBeat('pan2');
    cpuView.playBeat('pan2');
    sound.playClap(false);
    await waitMs(TIMING.pan2);
    if (sessionId !== loopSessionId) return;

    // Beat 3: ACT!
    setBeatDot(2);
    battleMsgEl.textContent = 'ACT！！ （ここで確定！）';
    playerView.playBeat('act');
    cpuView.playBeat('act');
    sound.playClap(true);
    sound.playActCue();
    await waitMs(TIMING.act);
    if (sessionId !== loopSessionId) return;

    // Beat 4: 行動処理（入力締切 → 同時オープン＆ダメージ処理）
    canInputNow = false;
    setBeatDot(3);
    updateCommandButtons();

    const cpuChoice = chooseCpuAction(battle);
    const result = resolveTurn(battle, queuedAction, cpuChoice);

    battleMsgEl.textContent = result.summary;
    playOutcomeVisuals(result);
    updateHud();

    await waitMs(TIMING.resolve);
    if (sessionId !== loopSessionId) return;
  }

  if (sessionId === loopSessionId && battle && battle.winner) {
    finishBattle(battle.winner);
  }
}

function finishBattle(winner) {
  canInputNow = false;
  setBeatDot(-1);

  if (winner === 'player') {
    playerView.playMatchEnd(true, false);
    cpuView.playMatchEnd(false, false);
    resultTitleEl.textContent = 'かった！！';
    resultTitleEl.style.color = '#ff7b00';
    resultDetailEl.textContent = `${battle.turn}ターンで ${battle.cpu.name} に勝利！（残りHP ${battle.player.hp}）`;
    sound.playResult(true);
  } else if (winner === 'cpu') {
    playerView.playMatchEnd(false, false);
    cpuView.playMatchEnd(true, false);
    resultTitleEl.textContent = 'まけた…';
    resultTitleEl.style.color = '#ef476f';
    resultDetailEl.textContent = `${battle.cpu.name} に敗北…ステータスや読みを変えて再挑戦しよう！`;
    sound.playResult(false);
  } else {
    playerView.playMatchEnd(false, true);
    cpuView.playMatchEnd(false, true);
    resultTitleEl.textContent = 'ひきわけ！';
    resultTitleEl.style.color = '#118ab2';
    resultDetailEl.textContent = '相打ち！互角の名勝負！';
    sound.playResult(true);
  }

  resultOverlayEl.classList.remove('hidden');
}

function startCpuBattle() {
  sound.ensureContext();
  loopSessionId += 1;
  resultOverlayEl.classList.add('hidden');
  resetBeamFx();

  battle = createBattleState(playerStats, selectedDiff);
  queuedAction = 'charge';
  canInputNow = false;

  showScreen('battle');
  updateHud();
  runRhythmBattleLoop(loopSessionId);
}

function stopBattleAndReturnHome() {
  loopSessionId += 1;
  canInputNow = false;
  battle = null;
  resultOverlayEl.classList.add('hidden');
  showScreen('home');
}

// ===== イベント登録 =====
function setupEvents() {
  // ステータス増減
  document.querySelectorAll('.step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stat = btn.dataset.stat;
      const delta = Number(btn.dataset.delta);
      const used = playerStats.hp + playerStats.atk + playerStats.ki;
      if (delta > 0 && (used >= TOTAL_STAT_POINTS || playerStats[stat] >= MAX_STAT_PER_ITEM)) return;
      if (delta < 0 && playerStats[stat] <= 0) return;

      playerStats[stat] += delta;
      saveStats();
      sound.playSelect();
      renderHomeStats();
    });
  });

  // プリセット
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.preset;
      if (PRESETS[key]) {
        playerStats = { ...PRESETS[key] };
        saveStats();
        sound.playSelect();
        renderHomeStats();
      }
    });
  });

  // 難易度選択
  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDiff = btn.dataset.diff;
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('selected', b === btn));
      sound.playSelect();
    });
  });

  // バトル開始・終了・再戦
  document.getElementById('btn-start-cpu').addEventListener('click', startCpuBattle);
  document.getElementById('btn-rematch').addEventListener('click', startCpuBattle);
  document.getElementById('btn-back-home').addEventListener('click', stopBattleAndReturnHome);
  document.getElementById('btn-retire').addEventListener('click', stopBattleAndReturnHome);

  // ミュート切替
  btnMute.addEventListener('click', () => {
    sound.toggleMute();
    syncMuteButton();
  });

  // コマンドボタン（pointerdown でスマホのタップ遅延をゼロに！）
  document.querySelectorAll('.cmd-btn').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      selectAction(btn.dataset.action);
    });
    btn.addEventListener('click', () => {
      selectAction(btn.dataset.action);
    });
  });

  // PC確認用キーボードショートカット（1:ためる 2:ガード 3:うつ）
  window.addEventListener('keydown', (e) => {
    if (!screenBattle.classList.contains('active')) return;
    const keyMap = {
      '1': 'charge',
      '2': 'guard',
      '3': 'shoot'
    };
    if (keyMap[e.key]) {
      selectAction(keyMap[e.key]);
    }
  });
}

// 初期化
initKiPips(cpuKiPipsEl);
initKiPips(playerKiPipsEl);
syncMuteButton();
renderHomeStats();
setupEvents();
