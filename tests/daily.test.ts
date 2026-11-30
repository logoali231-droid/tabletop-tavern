import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claimDailyReward,
  claimQuest,
  createInitialState,
  getDailyRewardStatus,
  DAILY_REWARD_INTERVAL_MS,
} from '../src/utils/game';
import { normalizeSave } from '../src/utils/save';

const DAY = DAILY_REWARD_INTERVAL_MS;

test('a recompensa diária começa no dia 1 e só pode ser coletada uma vez', () => {
  const now = Date.now();
  const state = createInitialState();
  const status = getDailyRewardStatus(state, now);
  assert.equal(status.canClaim, true);
  assert.equal(status.cycleDay, 1);

  const next = claimDailyReward(state, now);
  assert.ok(next);
  assert.equal(next.dailyStreak, 1);
  assert.equal(next.players, 500);
  assert.equal(getDailyRewardStatus(next, now).canClaim, false);
  assert.equal(claimDailyReward(next, now), null);
});

test('o ciclo diário paga os sete dias e recomeça depois do sétimo', () => {
  let state = createInitialState();
  let now = Date.now();
  for (let day = 1; day <= 7; day += 1) {
    state = claimDailyReward(state, now) ?? state;
    now += DAY;
  }
  assert.equal(state.dailyStreak, 7);
  const waiting = getDailyRewardStatus(state, now - 1);
  assert.equal(waiting.canClaim, false);
  assert.equal(waiting.claimedDays, 7);

  const nextCycle = getDailyRewardStatus(state, now);
  assert.equal(nextCycle.canClaim, true);
  assert.equal(nextCycle.cycleDay, 1);
  assert.equal(nextCycle.claimedDays, 0);
});

test('ficar mais de 48h fora zera a sequência diária', () => {
  const now = Date.now();
  const state = createInitialState();
  state.dailyStreak = 4;
  state.lastDailyReward = now - DAY * 3;

  const status = getDailyRewardStatus(state, now);
  assert.equal(status.cycleDay, 1);
  assert.equal(status.claimedDays, 0);
  assert.equal(status.canClaim, true);
});

test('missão só paga uma vez e preserva a conclusão', () => {
  const state = createInitialState();
  state.clicks = 50;

  const next = claimQuest(state, 'q_click50');
  assert.ok(next);
  assert.equal(next.players, 1000);
  assert.deepEqual(next.questsCompleted, ['q_click50']);
  assert.equal(claimQuest(next, 'q_click50'), null);
});

test('save antigo do main migra lastSaved, diário e missões', () => {
  const raw = {
    players: 123,
    lastSaved: 1_700_000_000_000,
    dailyStreak: 2,
    lastDailyReward: 1_700_000_000_000,
    questsCompleted: ['q_click50', 'missao-inexistente'],
    minigamePlays: 4,
  };
  const state = normalizeSave(raw);
  assert.ok(state);
  assert.equal(state.lastSeen, 1_700_000_000_000);
  assert.equal(state.dailyStreak, 2);
  assert.deepEqual(state.questsCompleted, ['q_click50']);
  assert.equal(state.minigamePlays, 4);
});
