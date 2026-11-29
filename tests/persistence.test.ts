import test from 'node:test';
import assert from 'node:assert/strict';
import { buildingsData } from '../src/data/gameData';
import { createInitialState, getProduction } from '../src/utils/game';
import {
  SAVE_BACKUP_KEY,
  SAVE_KEY,
  SAVE_VERSION,
  loadGame,
  normalizeSave,
  serializeSave,
} from '../src/utils/save';

/* O jogo roda no navegador; o teste injeta um localStorage de mentira. */
const store = new Map<string, string>();
(globalThis as unknown as {
  localStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
}).localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => {
    store.set(key, String(value));
  },
  removeItem: (key: string) => {
    store.delete(key);
  },
};

const building = buildingsData[0];
const HOUR = 3600 * 1000;

function writeSave(key: string, payload: unknown): void {
  store.set(key, JSON.stringify(payload));
}

test('normalizeSave completa um save mínimo com o estado inicial', () => {
  const state = normalizeSave({ players: 42 });
  assert.ok(state);
  assert.equal(state.players, 42);
  assert.equal(state.campaigns, 0);
  assert.deepEqual(state.buildings, {});
  assert.deepEqual(state.diceSet, ['d4']);
  assert.equal(state.soundOn, true);
  assert.equal(typeof state.daily.date, 'string');
});

test('normalizeSave recusa payload que não é um save', () => {
  assert.equal(normalizeSave(null), null);
  assert.equal(normalizeSave('nada'), null);
  assert.equal(normalizeSave({ players: 'muitos' }), null);
});

test('um save antigo e mal editado não quebra o jogo', () => {
  const state = normalizeSave({
    players: 10,
    campaigns: -5,
    legends: 'x',
    buildings: { [building.id]: -3, naoExiste: 4 },
    diceSet: ['d6', 'dadoFalso'],
    masteryLevels: { [building.id]: 99 },
    activeBoosts: [{ id: 'x' }],
    pest: { spawnedAt: 1, clicks: 0 },
    saveVersion: SAVE_VERSION,
  });
  assert.ok(state);
  assert.equal(state.campaigns, 0);
  assert.equal(state.legends, 0);
  assert.equal(state.buildings[building.id], undefined);
  assert.equal(state.diceSet[0], 'd4', 'o d4 volta se o save não o tiver');
  assert.ok(state.masteryLevels[building.id] <= 5);
  assert.deepEqual(state.activeBoosts, []);
  assert.equal(state.pest, null);
});

test('serializeSave tira bônus e goblin de sessão e carimba o formato', () => {
  const state = {
    ...createInitialState(),
    activeBoosts: [{ id: 'b', name: 'Bônus', desc: '', prodMult: 2, clickMult: 1, timeLeft: 10 }],
    pest: { spawnedAt: 1, clicks: 2 },
  };
  const parsed = JSON.parse(serializeSave(state));
  assert.deepEqual(parsed.activeBoosts, []);
  assert.equal(parsed.pest, null);
  assert.equal(parsed.saveVersion, SAVE_VERSION);
  assert.ok(parsed.lastSeen > 0);
});

test('ida e volta do save preserva o progresso permanente', () => {
  const state = {
    ...createInitialState(),
    playersEarned: 12_345,
    campaigns: 7,
    legends: 3,
    publications: 9,
    publicationsEarned: 4,
    achievements: ['a', 'b'],
    studioLevels: { rascunho: 3 },
    masteryLevels: { [building.id]: 2 },
    diceSet: ['d4', 'd8'],
    equippedDie: 'd8',
    playTime: 999,
    dailyBestMs: 45_000,
  };
  const round = normalizeSave(JSON.parse(serializeSave(state)));
  assert.ok(round);
  assert.equal(round.playersEarned, state.playersEarned);
  assert.equal(round.campaigns, 7);
  assert.equal(round.legends, 3);
  assert.equal(round.publications, 9);
  assert.equal(round.publicationsEarned, 4);
  assert.deepEqual(round.achievements, ['a', 'b']);
  assert.deepEqual(round.studioLevels, { rascunho: 3 });
  assert.deepEqual(round.masteryLevels, { [building.id]: 2 });
  assert.deepEqual(round.diceSet, ['d4', 'd8']);
  assert.equal(round.equippedDie, 'd8');
  assert.equal(round.playTime, 999);
  assert.equal(round.dailyBestMs, 45_000);
});

test('o ganho offline usa a produção e o teto de 8 horas', () => {
  store.clear();
  const state = {
    ...createInitialState(),
    buildings: { [building.id]: 10 },
  };
  const production = getProduction(state);
  assert.ok(production.players > 0, 'a construção base deveria produzir jogadores');

  writeSave(SAVE_KEY, { ...state, lastSeen: Date.now() - 2 * HOUR });
  const twoHours = loadGame();
  assert.ok(twoHours.offline);
  assert.equal(Math.round(twoHours.offline.seconds), 7200);
  const expected = production.players * 7200 * 0.5;
  assert.ok(Math.abs(twoHours.offline.gains.players - expected) < expected * 0.01);
  assert.ok(twoHours.state.players >= twoHours.offline.gains.players - 1);

  writeSave(SAVE_KEY, { ...state, lastSeen: Date.now() - 30 * HOUR });
  const longGap = loadGame();
  assert.ok(longGap.offline);
  assert.equal(Math.round(longGap.offline.seconds), 8 * 3600, 'o ganho offline para em 8h');
});

test('save principal ilegível é recuperado do backup da sessão', () => {
  store.clear();
  store.set(SAVE_KEY, '{ isso não é json');
  writeSave(SAVE_BACKUP_KEY, { ...createInitialState(), playersEarned: 777 });
  const result = loadGame();
  assert.equal(result.recovered, true);
  assert.equal(result.state.playersEarned, 777);
  assert.equal(store.get(SAVE_KEY), undefined, 'o save quebrado sai da frente');
});

test('sem nada gravado, o jogo começa do zero sem erro', () => {
  store.clear();
  const result = loadGame();
  assert.equal(result.recovered, false);
  assert.equal(result.offline, null);
  assert.equal(result.state.playersEarned, 0);
});
