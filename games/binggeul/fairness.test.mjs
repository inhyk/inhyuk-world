// 공정함 검증: 몇 수 앞을 내다보는 봇이 모든 공격을 거의 맞지 않고 넘길 수 있어야 한다.
// "피할 길이 있다"는 것을 확인하는 검사다. 사람에게 쉬운지는 직접 해 봐야 안다. (전체를 도는 데 1분쯤 걸린다)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../public/play/binggeul/core.mjs';
import { playAttack, gameAt } from './bot.mjs';

// 패턴마다 봇에게 허용하는 맞은 횟수
const BUDGET = 1;
const run = (name, level, seed) => playAttack(gameAt(name, level, seed), { seed });

test('보통 난이도: 1막, 2막, 마지막 공격 모두 시드 세 개에서 피할 길이 있다', () => {
  for (const name of C.ALL) for (const seed of [7, 21, 33]) {
    const result = run(name, 1, seed);
    assert.ok(!result.dead, `${name} 시드 ${seed}: 가라앉음`);
    assert.ok(result.hits <= BUDGET, `${name} 시드 ${seed}: ${result.hits}번 맞음`);
    assert.ok(result.seconds > 5 && result.seconds < 25, `${name}: ${result.seconds}초 (공격이 너무 짧거나 끝나지 않음)`);
  }
});

test('매움 난이도에서도 모든 공격에 피할 길이 있다', () => {
  for (const name of C.ALL) {
    const result = run(name, 2, 11);
    assert.ok(result.hits <= BUDGET, `${name} 매움: ${result.hits}번 맞음`);
  }
});

test('가만히 있으면 맞는다 (위험이 진짜 위험인지)', () => {
  let total = 0;
  for (const name of C.ALL) {
    const g = gameAt(name, 1, 7);
    for (let i = 0; i < 3000 && g.mode === 'dodge'; i++) C.tick(g, C.STEP, {});
    total += g.stats.hits;
  }
  assert.ok(total >= C.ALL.length * 2, `가만히 있었는데 ${total}번밖에 안 맞음`);
});
