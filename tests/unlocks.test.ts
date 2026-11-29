import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../src/utils/game';
import { getVisibleSystems, isSystemVisible } from '../src/utils/unlocks';

test('quem abre o jogo pela primeira vez não vê os sistemas de meio de jogo', () => {
  const fresh = createInitialState();
  for (const id of ['studio', 'garden', 'dice', 'artifice', 'familiar', 'festival', 'pantheon', 'prestige', 'publish', 'editora'] as const) {
    assert.equal(isSystemVisible(fresh, id), false, `${id} não deveria aparecer no começo`);
  }
  // O básico continua à mão desde o primeiro minuto.
  assert.deepEqual(getVisibleSystems(fresh).sort(), ['achievements', 'chronicle']);
});

test('cada marco revela só o sistema que ele paga', () => {
  const base = createInitialState();
  assert.equal(isSystemVisible({ ...base, inspirationEarned: 1 }, 'studio'), true);
  assert.equal(isSystemVisible({ ...base, inspirationEarned: 1 }, 'garden'), true);
  assert.equal(isSystemVisible({ ...base, inspirationEarned: 1 }, 'prestige'), false);
  assert.equal(isSystemVisible({ ...base, diceEarned: 10 }, 'dice'), true);
  assert.equal(isSystemVisible({ ...base, artificerEarned: 1 }, 'artifice'), true);
});

test('uma campanha concluída abre prestígio, publicação e familiar', () => {
  const state = { ...createInitialState(), campaigns: 1 };
  for (const id of ['prestige', 'publish', 'familiar', 'festival'] as const) {
    assert.equal(isSystemVisible(state, id), true, `${id} deveria aparecer depois da 1ª campanha`);
  }
  assert.equal(isSystemVisible(state, 'pantheon'), false);
  assert.equal(isSystemVisible({ ...state, campaigns: 3 }, 'pantheon'), true);
});

test('sistemas já usados num save antigo nunca somem', () => {
  const legacy = {
    ...createInitialState(),
    studioLevels: { rascunho: 2 },
    garden: [{ seedId: 'rumor', plantedAt: 1 }],
    diceSet: ['d4', 'd8'],
    masteryLevels: { taverna: 1 },
    pantheon: ['algumDeus', null],
    publicationsEarned: 1,
  };
  const visible = getVisibleSystems(legacy);
  for (const id of ['studio', 'garden', 'dice', 'artifice', 'pantheon', 'editora'] as const) {
    assert.ok(visible.includes(id), `${id} deveria continuar visível`);
  }
});
