import test from 'node:test';
import assert from 'node:assert/strict';
import { researchData } from '../src/data/gameData';
import {
  RESEARCH_HUNGER_ID,
  createInitialState,
  finishResearch,
  isTavernHungry,
  prestigeReset,
  publishReset,
  spawnLarva,
  startResearch,
  unlockAdvisor,
} from '../src/utils/game';
import { isAdvisorUnlocked } from '../src/utils/advisor';

test('o Conselheiro não aparece só por juntar jogadores', () => {
  const rich = { ...createInitialState(), playersEarned: 50_000_000 };
  assert.equal(isAdvisorUnlocked(rich), false);
  assert.equal(unlockAdvisor(rich).advisorUnlocked, false);
});

test('a primeira campanha abre o Conselheiro e ele fica gravado', () => {
  const state = { ...createInitialState(), playersEarned: 1_000_000 };
  const unlocked = unlockAdvisor(state);
  assert.equal(unlocked.advisorUnlocked, false, 'ainda não houve prestígio');

  const afterPrestige = prestigeReset(unlocked);
  assert.equal(afterPrestige.campaigns, 1);
  assert.equal(afterPrestige.advisorUnlocked, true);
  assert.equal(isAdvisorUnlocked(afterPrestige), true);
});

test('publicar mantém o Conselheiro de quem já o tinha', () => {
  const state = {
    ...createInitialState(),
    campaigns: 12,
    advisorUnlocked: true,
  };
  const published = publishReset(state);
  assert.equal(published.advisorUnlocked, true);
});

test('as larvas (wrinklers) só existem depois da bênção do Centro de Pesquisa', () => {
  const withoutCenter = { ...createInitialState(), playersEarned: 1e9 };
  assert.equal(startResearch(withoutCenter, RESEARCH_HUNGER_ID), null);
  assert.equal(spawnLarva(withoutCenter), null);
  assert.equal(isTavernHungry(withoutCenter), false);
});

test('a linha de pesquisa termina em Uma Só Mente e libera as larvas', () => {
  const previous = researchData.filter((project) => project.id !== RESEARCH_HUNGER_ID).map((project) => project.id);
  const state = {
    ...createInitialState(),
    // O Centro de Pesquisa só é comprado com Destino, ou seja, depois do prestígio.
    prestigeUpgradesBought: ['researchCenter'],
    research: { active: null, startedAt: null, done: previous },
    playersEarned: 1e9,
  };
  const project = researchData.find((entry) => entry.id === RESEARCH_HUNGER_ID);
  assert.ok(project);
  state[project.cost.resource] = project.cost.amount;

  const started = startResearch(state, RESEARCH_HUNGER_ID);
  assert.ok(started, 'com o Centro comprado, a pesquisa deveria começar');
  const done = finishResearch(started, RESEARCH_HUNGER_ID);
  assert.equal(isTavernHungry(done), true);

  const withLarva = spawnLarva(done);
  assert.ok(withLarva);
  assert.equal(withLarva.larvae.length, 1);
});
