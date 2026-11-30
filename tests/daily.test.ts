import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claimDailyReward,
  claimQuest,
  createInitialState,
  getDailyRewardLabel,
  getDailyRewardParts,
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

test('missões de meio de jogo seguem prestígio, publicações e Mesas ao Vivo', () => {
  const state = createInitialState();
  for (const id of ['q_prestige1', 'q_boss10', 'q_publish1']) {
    assert.equal(claimQuest(state, id), null, `${id} não deve estar pronta no começo`);
  }

  const afterPrestige = claimQuest({ ...state, campaigns: 1 }, 'q_prestige1');
  assert.ok(afterPrestige);
  assert.equal(afterPrestige.dice, 50);
  assert.equal(afterPrestige.inspiration, 5);
  assert.ok(afterPrestige.questsCompleted.includes('q_prestige1'));

  const afterBoss = claimQuest({ ...state, bossesDefeated: 10 }, 'q_boss10');
  assert.ok(afterBoss);
  assert.equal(afterBoss.artificerDice, 1);

  const afterPublish = claimQuest({ ...state, publicationsEarned: 3 }, 'q_publish3');
  assert.ok(afterPublish);
  assert.equal(afterPublish.fate, 5);
  assert.equal(afterPublish.artificerDice, 2);
});

test('save antigo aceita as missões novas e mantém as concluídas', () => {
  const state = normalizeSave({ players: 100, questsCompleted: ['q_prestige1', 'q_publish3', 'nao-existe'] });
  assert.ok(state);
  assert.deepEqual(state.questsCompleted, ['q_prestige1', 'q_publish3']);
});

test('os prêmios diários acompanham a produção da taverna', () => {
  const early = createInitialState();
  assert.deepEqual(getDailyRewardParts(early, 1), [{ resource: 'players', amount: 500 }]);

  const mid = createInitialState();
  mid.buildings.gameTable = 1000; // 0.2 jogadores/s cada
  const day1 = getDailyRewardParts(mid, 1);
  assert.equal(day1.length, 1);
  assert.ok(day1[0].amount > 500, 'o prêmio escalado deve superar o piso');
  assert.match(getDailyRewardLabel(mid, 1), /jogadores$/u);

  const claimed = claimDailyReward(mid, Date.now());
  assert.ok(claimed);
  assert.equal(claimed.players, day1[0].amount);
});

test('o dia 7 continua fechando o ciclo com 1 Destino', () => {
  const state = createInitialState();
  assert.deepEqual(getDailyRewardParts(state, 7), [{ resource: 'fate', amount: 1 }]);
  assert.equal(getDailyRewardLabel(state, 7), '1 destino');
});

test('save anterior ao ciclo diário ainda coleta o piso do dia 1', () => {
  const state = normalizeSave({ players: 123 });
  assert.ok(state);
  assert.equal(state.lastDailyReward, 0);
  const next = claimDailyReward(state, Date.now());
  assert.ok(next);
  assert.equal(next.players, 623);
  assert.equal(next.dailyStreak, 1);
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
