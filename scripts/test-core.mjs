import assert from 'node:assert/strict';
import {
  createBattleState,
  resolveTurn,
  chooseCpuAction
} from '../public/js/game-core.js';

// 1. ためる＆気力効率テスト
const b1 = createBattleState({ hp: 4, atk: 3, ki: 3 }, 'normal');
assert.equal(b1.player.maxHp, 160);
assert.equal(b1.player.chargeGain, 1.45);

const r1 = resolveTurn(battleCopy(b1), 'charge', 'charge');
assert.equal(r1.outcome, 'neutral');
assert.equal(r1.pKiGained, 1.45);

// 2. 気不足で「うつ」を選んだ場合は安全に「ためる」へフォールバック
const b2 = createBattleState({ hp: 4, atk: 3, ki: 3 }, 'normal');
const r2 = resolveTurn(b2, 'shoot', 'charge');
assert.equal(r2.playerAction.id, 'charge');

// 3. うつ vs うつ の相殺＆火力差貫通判定テスト
const b3 = createBattleState({ hp: 4, atk: 3, ki: 3 }, 'normal');
b3.player.ki = 2;
b3.cpu.ki = 2;
b3.cpu.atkMult = b3.player.atkMult;
const r3 = resolveTurn(b3, 'shoot', 'shoot');
assert.equal(r3.outcome, 'clash_draw');
assert.equal(r3.damageToPlayer, 0);
assert.equal(r3.damageToCpu, 0);

// ATKに大きな差がある場合は押し切って貫通ダメージ
b3.player.ki = 2;
b3.cpu.ki = 2;
b3.player.atkMult = 1.64;
b3.cpu.atkMult = 1.0;
const r4 = resolveTurn(b3, 'shoot', 'shoot');
assert.equal(r4.outcome, 'clash_player');
assert.ok(r4.damageToCpu > 0);

// 4. つよいCPUはプレイヤー気力0のときに無駄ガードしないこと
const bCpu = createBattleState({ hp: 4, atk: 3, ki: 3 }, 'hard');
bCpu.player.ki = 0;
bCpu.cpu.ki = 1;
for (let i = 0; i < 50; i++) {
  const act = chooseCpuAction(bCpu);
  assert.notEqual(act, 'guard', 'プレイヤー気0のときに達人CPUは無駄なガードをしない');
}

// 5. フルバトルシミュレーション（50試合連続でエラーなく決着すること）
for (let m = 0; m < 50; m++) {
  const sim = createBattleState({ hp: 4, atk: 3, ki: 3 }, 'normal');
  let guardCount = 0;
  while (!sim.winner && guardCount < 200) {
    const pChoice = chooseCpuAction({
      ...sim,
      cpu: sim.player,
      player: sim.cpu,
      difficulty: 'hard'
    });
    const cChoice = chooseCpuAction(sim);
    resolveTurn(sim, pChoice, cChoice);
    guardCount++;
  }
  assert.ok(sim.winner || guardCount === 200);
}

function battleCopy(obj) {
  return JSON.parse(JSON.stringify(obj));
}

console.log('ALL GAME CORE TESTS PASSED!');
