import test from 'node:test';
import assert from 'node:assert/strict';
import { buildingsData } from '../src/data/gameData';
import {
  COST_GROWTH,
  buildingCost,
  bulkCost,
  createInitialState,
  getWeakestBuildingType,
  maxAffordable,
  sellRefund,
  tryBuyBuilding,
  trySellBuilding,
} from '../src/utils/game';

const building = buildingsData[0];
const base = building.baseCost;
const resource = building.costRes;

test('o custo de uma unidade cresce 15% por unidade já comprada', () => {
  assert.equal(buildingCost(base, 0), base);
  assert.equal(buildingCost(100, 0), 100);
  assert.equal(buildingCost(100, 10), Math.floor(100 * COST_GROWTH ** 10));
});

test('a Mesa Enxuta sugere o tipo de menor contribuição relativa', () => {
  const state = createInitialState();
  state.buildings = { ...state.buildings, gameTable: 10, tavern: 1 };
  const weakest = getWeakestBuildingType(state);
  assert.equal(weakest?.id, 'gameTable');
  assert.equal(weakest?.owned, 10);
  assert.ok((weakest?.share ?? 1) < 0.2);
});

test('compra em lote cobra a soma exata dos custos individuais', () => {
  let expected = 0;
  for (let owned = 0; owned < 10; owned += 1) expected += buildingCost(100, owned);
  assert.equal(bulkCost(100, 0, 10), expected);
  assert.equal(bulkCost(100, 5, 3), buildingCost(100, 5) + buildingCost(100, 6) + buildingCost(100, 7));
});

test('maxAffordable respeita o saldo: um a mais já não cabe', () => {
  const bank = 5000;
  const count = maxAffordable(base, 0, bank);
  assert.ok(count > 0);
  assert.ok(bulkCost(base, 0, count) <= bank);
  assert.ok(bulkCost(base, 0, count + 1) > bank);
});

test('vender devolve metade do que as unidades custaram', () => {
  const refund = sellRefund(base, 5, 5);
  assert.equal(refund, Math.floor(bulkCost(base, 0, 5) * 0.5));
  assert.equal(sellRefund(base, 5, 0), 0);
  assert.equal(sellRefund(base, 0, 5), 0);
});

test('tryBuyBuilding compra em lote e debita o custo do lote', () => {
  const start = { ...createInitialState(), [resource]: 1_000_000 };
  const cost = bulkCost(base, 0, 10);
  const next = tryBuyBuilding(start, building.id, 10);
  assert.ok(next, 'a compra deveria ser aceita');
  assert.equal(next.buildings[building.id], 10);
  assert.equal(next[resource], 1_000_000 - cost);
});

test('tryBuyBuilding recusa quando falta recurso ou a quantidade é zero', () => {
  const broke = { ...createInitialState(), [resource]: 0 };
  assert.equal(tryBuyBuilding(broke, building.id, 1), null);
  const rich = { ...createInitialState(), [resource]: 1_000_000 };
  assert.equal(tryBuyBuilding(rich, building.id, 0), null);
});

test('trySellBuilding devolve metade e zera as unidades vendidas', () => {
  const start = {
    ...createInitialState(),
    buildings: { [building.id]: 5 },
    [resource]: 0,
  };
  const next = trySellBuilding(start, building.id, 'max');
  assert.ok(next);
  assert.equal(next.buildings[building.id], 0);
  assert.equal(next[resource], sellRefund(base, 5, 5));
});

test('regra Mesa Enxuta bloqueia o sétimo tipo de construção', () => {
  const types = buildingsData.slice(0, 7);
  const owned: Record<string, number> = {};
  for (const entry of types.slice(0, 6)) owned[entry.id] = 1;
  const state = {
    ...createInitialState(),
    activeRule: 'fiveBuildings',
    buildings: owned,
  };
  const seventh = types[6];
  state[seventh.costRes] = 1_000_000;
  assert.equal(tryBuyBuilding(state, seventh.id, 1), null, 'o sétimo tipo deveria ser recusado');
  // Comprar mais de um tipo já aberto continua permitido.
  const sixth = types[5];
  state[sixth.costRes] = 1_000_000;
  assert.ok(tryBuyBuilding(state, sixth.id, 1));
});
