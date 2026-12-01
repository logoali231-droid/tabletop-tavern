import test from 'node:test';
import assert from 'node:assert/strict';
import { buildingsData } from '../src/data/gameData';
import {
  CAMPAIGN_RULES,
  createInitialState,
  getFateGain,
  getFateYieldCap,
  getLegendGain,
  getNextFatePlayers,
  getProduction,
  prestigeReset,
  publishReset,
} from '../src/utils/game';

const building = buildingsData[0];

/** Estado no fim de uma saga cheia: tudo o que dá para perder e tudo o que deve ficar. */
function endgameState() {
  return {
    ...createInitialState(),
    players: 4_000_000,
    playersEarned: 1e9,
    gold: 5_000,
    goldEarned: 50_000,
    fate: 4,
    campaigns: 12,
    campaignMultiplier: 1.2,
    buildings: { [building.id]: 40, [buildingsData[1].id]: 7 },
    upgradesBought: ['algumaMelhoria'],
    prestigeUpgradesBought: [],
    bossesDefeated: 3,
    legends: 2,
    publications: 7,
    publicationsEarned: 3,
    editorialUpgrades: [],
    achievements: ['primeiraConquista'],
    diceSet: ['d4', 'd6'],
    equippedDie: 'd6',
    studioLevels: { rascunho: 4 },
    masteryLevels: { [building.id]: 2 },
    hybridSeeds: ['hybridCruzada'],
    plotsHarvested: 6,
    familiar: { xp: 600, aura: null, curve: 2 },
    playTime: 1234,
  };
}

test('prestígio conta a campanha e paga o Destino da saga', () => {
  const state = endgameState();
  const gained = getFateGain(state);
  assert.ok(gained > 0);
  const next = prestigeReset(state);
  assert.equal(next.campaigns, state.campaigns + 1);
  assert.equal(next.fate, state.fate + gained);
  assert.equal(next.fateEarned, state.fateEarned + gained);
});

test('o Destino por campanha cresce duas unidades por década', () => {
  const state = createInitialState();
  const at = (playersEarned: number) => getFateGain({ ...state, playersEarned });

  assert.equal(at(0), 0);
  assert.equal(at(99_999), 0);
  assert.equal(at(100_000), 2);
  assert.equal(at(999_999), 2);
  assert.equal(at(1_000_000), 4);
  assert.equal(at(10_000_000), 6);
  assert.equal(at(1e18), 28);
});

test('o próximo Destino pede a próxima década de jogadores', () => {
  const state = { ...createInitialState(), playersEarned: 100_000 };
  assert.equal(getFateGain(state), 2);
  assert.equal(getNextFatePlayers(state), 1_000_000);

  const deeper = { ...createInitialState(), playersEarned: 10_000_000 };
  assert.equal(getFateGain(deeper), 6);
  assert.equal(getNextFatePlayers(deeper), 100_000_000);
});

test('o Destino passivo nasce do teto de uma campanha a cada 12h', () => {
  const state = { ...createInitialState(), playersEarned: 1e9 };
  const cap = getFateYieldCap(state);
  assert.ok(cap > 0);
  assert.ok(getProduction(state).fate >= cap - 1e-9);
  assert.ok(cap * 12 * 3600 <= getFateGain(state) + 1e-9);
});

test('construções de Destino somam pontos por campanha, não Destino/s', () => {
  const bare = { ...createInitialState(), playersEarned: 1e9 };
  const fateTypes = buildingsData.filter((entry) => entry.givesFatePoint);
  assert.equal(fateTypes.length, 12);
  const ofTypes = (count: number) => ({
    ...bare,
    buildings: Object.fromEntries(fateTypes.slice(0, count).map((entry) => [entry.id, 1])),
  });

  const two = ofTypes(2);
  const three = ofTypes(3);
  const all = ofTypes(12);
  // O passivo continua preso ao teto: nenhuma construção tem taxa própria.
  assert.equal(getProduction(three).fate, getFateYieldCap(three));
  assert.equal(getFateGain(two), getFateGain(bare), 'dois tipos ainda não somam um ponto');
  assert.equal(getFateGain(three), getFateGain(bare) + 1, 'cada 3 tipos somam +1');
  assert.equal(getFateGain(all), getFateGain(bare) + 4, 'o bônus para em +4');
});

test('os bônus de Destino multiplicam os pontos já calculados', () => {
  const state = { ...createInitialState(), playersEarned: 1e8 };
  assert.equal(getFateGain(state), 8);
  const amplified = { ...state, prestigeUpgradesBought: ['fateAmplifier'] };
  assert.equal(getFateGain(amplified), 10, '+25% sobre 8 pontos vale dois pontos inteiros');
  assert.equal(getNextFatePlayers(amplified), 1e9);
});

test('prestígio zera a corrida e preserva o que é permanente', () => {
  const state = endgameState();
  const next = prestigeReset(state);

  assert.deepEqual(next.buildings, {}, 'construções da campanha não sobrevivem sem a bênção');
  assert.deepEqual(next.upgradesBought, []);
  assert.equal(next.campaignMultiplier, 1 + 13 * 0.1);

  assert.equal(next.legends, state.legends);
  assert.equal(next.publications, state.publications);
  assert.equal(next.publicationsEarned, state.publicationsEarned);
  assert.deepEqual(next.achievements, state.achievements);
  assert.deepEqual(next.diceSet, state.diceSet);
  assert.equal(next.equippedDie, state.equippedDie);
  assert.deepEqual(next.studioLevels, state.studioLevels);
  assert.deepEqual(next.masteryLevels, state.masteryLevels);
  assert.deepEqual(next.hybridSeeds, state.hybridSeeds);
  assert.equal(next.plotsHarvested, state.plotsHarvested);
  assert.equal(next.bossesDefeated, state.bossesDefeated);
  assert.equal(next.playTime, state.playTime);
  assert.equal(next.familiar.xp, state.familiar.xp);
});

test('prestígio mantém a regra escolhida e paga o bônus da campanha concluída', () => {
  const rule = CAMPAIGN_RULES[0];
  const state = { ...endgameState(), activeRule: rule.id, pendingRule: rule.id };
  const next = prestigeReset(state);
  assert.equal(next.activeRule, rule.id);
  assert.equal(next.pendingRule, rule.id);
  assert.equal(next.ruleCampaigns[rule.id], 1);
});

test('campanha com Mãos Atadas começa com caixa para a primeira construção', () => {
  const state = {
    ...createInitialState(),
    activeRule: 'noClicks',
    pendingRule: 'noClicks',
    playersEarned: 250_000,
  };
  const next = prestigeReset(state);
  assert.equal(next.activeRule, 'noClicks');
  assert.ok(next.players >= buildingsData[0].baseCost, 'sem caixa inicial a regra travava o jogo');
});

test('publicar exige campanhas suficientes para valer uma Lenda', () => {
  const short = { ...endgameState(), campaigns: 9 };
  assert.equal(getLegendGain(short), 0);
  assert.equal(publishReset(short).campaigns, 9, 'sem Lenda, publicar não deve resetar nada');

  const ready = endgameState();
  const gained = getLegendGain(ready);
  assert.equal(gained, 2);
  const next = publishReset(ready);
  assert.equal(next.legends, ready.legends + gained);
  assert.equal(next.publications, ready.publications + 3);
  assert.equal(next.publicationsEarned, ready.publicationsEarned + 1);
});

test('publicar apaga o Destino e as bênçãos, mas nunca o histórico', () => {
  const state = { ...endgameState(), fateEarned: 500 };
  const next = publishReset(state);
  assert.equal(next.fate, 0);
  assert.equal(next.fateEarned, 500, 'Destino vitalício é estatística, não saldo');
  assert.deepEqual(next.prestigeUpgradesBought, []);
  assert.equal(next.campaigns, 0);
  // Publicar paga conquistas novas, mas nenhuma conquista antiga pode sumir.
  assert.ok(next.achievements.includes('primeiraConquista'));
  assert.ok(next.achievements.length >= state.achievements.length);
  assert.equal(next.playTime, state.playTime);
  assert.deepEqual(next.masteryLevels, state.masteryLevels);
});
