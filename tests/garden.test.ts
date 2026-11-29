import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, getCrossbreed, tryHarvestPlot } from '../src/utils/game';

const now = Date.now();
const HOURS = 10 * 3600 * 1000;

function plot(seedId: string) {
  return { seedId, plantedAt: now - HOURS };
}

test('duas tramas maduras e diferentes lado a lado geram um híbrido', () => {
  const state = {
    ...createInitialState(),
    garden: [plot('rumor'), plot('encounter')],
    hybridSeeds: [],
  };
  const hybrid = getCrossbreed(state, 0, now);
  assert.ok(hybrid, 'deveria haver um híbrido para o par');
  assert.notEqual(hybrid.id, 'rumor');
});

test('duas tramas iguais não cruzam', () => {
  const state = {
    ...createInitialState(),
    garden: [plot('rumor'), plot('rumor')],
    hybridSeeds: [],
  };
  assert.equal(getCrossbreed(state, 0, now), null);
});

test('colher guarda o híbrido descoberto no save', () => {
  const state = {
    ...createInitialState(),
    garden: [plot('rumor'), plot('encounter')],
    hybridSeeds: [],
  };
  const result = tryHarvestPlot(state, 0, now);
  assert.ok(result);
  assert.ok(result.hybrid, 'a colheita deveria anunciar o híbrido');
  assert.equal(result.state.garden[0], null);
  assert.deepEqual(result.state.hybridSeeds, [result.hybrid.id]);
  assert.equal(result.state.plotsHarvested, 1);
});

test('o mesmo híbrido não é descoberto duas vezes', () => {
  const base = {
    ...createInitialState(),
    garden: [plot('rumor'), plot('encounter')],
    hybridSeeds: [] as string[],
  };
  const known = getCrossbreed(base, 0, now);
  assert.ok(known);
  const state = { ...base, hybridSeeds: [known.id] };
  const result = tryHarvestPlot(state, 0, now);
  assert.ok(result);
  assert.equal(result.hybrid, undefined);
  assert.deepEqual(result.state.hybridSeeds, [known.id]);
});

test('trama verde ainda não pode ser colhida', () => {
  const state = {
    ...createInitialState(),
    garden: [{ seedId: 'rumor', plantedAt: now }],
  };
  assert.equal(tryHarvestPlot(state, 0, now), null);
});
