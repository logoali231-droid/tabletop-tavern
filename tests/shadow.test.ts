import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAchievements, createInitialState, getFameBonus } from '../src/utils/game';
import { serializeSave, normalizeSave } from '../src/utils/save';

test('conquistas-sombra começam escondidas', () => {
  const fresh = createInitialState();
  assert.deepEqual(fresh.shadowAchievements, []);
  assert.equal(fresh.notation, 'short');
});

test('uma condição-sombra desbloqueia sem dar fama', () => {
  const state = {
    ...createInitialState(),
    diceSet: ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'],
  };
  const next = applyAchievements(state);
  assert.ok(next.shadowAchievements.includes('shadowColecaoCompleta'));
  assert.equal(next.achievements.length, state.achievements.length);
  assert.equal(getFameBonus(next), getFameBonus(state));
});

test('a cauda longa só abre com os contadores vitalícios cheios', () => {
  const base = createInitialState();
  const near = applyAchievements({
    ...base,
    campaigns: 999,
    goldenDiceCollected: 27776,
    publicationsEarned: 999,
    playTime: 1095 * 86400 - 1,
  });
  assert.ok(!near.shadowAchievements.includes('shadowCicloSemFim'));
  assert.ok(!near.shadowAchievements.includes('shadowSeteFerraduras'));
  assert.ok(!near.shadowAchievements.includes('shadowEditoraMilenar'));
  assert.ok(!near.shadowAchievements.includes('shadowTresAnosDeTaverna'));

  const far = applyAchievements({
    ...base,
    campaigns: 1000,
    goldenDiceCollected: 27777,
    publicationsEarned: 1000,
    diceRolls: 100000,
    plotsHarvested: 100000,
    pestsExpelled: 10000,
    playTime: 1095 * 86400,
  });
  for (const id of [
    'shadowCicloSemFim',
    'shadowSeteFerraduras',
    'shadowEditoraMilenar',
    'shadowMaoCalejada',
    'shadowColheitaEterna',
    'shadowPragaDeGoblins',
    'shadowUmAnoDeTaverna',
    'shadowTresAnosDeTaverna',
  ]) {
    assert.ok(far.shadowAchievements.includes(id), `${id} deveria abrir`);
    assert.ok(!far.achievements.includes(id), `${id} não pode virar fama`);
  }
});

test('conquistas-sombra e preferências sobrevivem ao save', () => {
  const state = applyAchievements({
    ...createInitialState(),
    diceSet: ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'],
    notation: 'scientific' as const,
    highContrast: true,
    reducedMotion: true,
  });
  const round = normalizeSave(JSON.parse(serializeSave(state)));
  assert.ok(round);
  assert.ok(round.shadowAchievements.includes('shadowColecaoCompleta'));
  assert.equal(round.notation, 'scientific');
  assert.equal(round.highContrast, true);
  assert.equal(round.reducedMotion, true);
});
