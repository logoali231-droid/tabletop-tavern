/**
 * Simulador de progressão do Tabletop Tavern.
 *
 * Ferramenta de desenvolvimento: roda as funções puras de src/utils/game.ts
 * sem React e imprime tempo até cada marco, pontos mortos de compra e quais
 * construções a política nunca comprou. Não entra no build do jogo.
 *
 * Uso: npm run sim -- <horas> [cliquesPorSegundo] [--rule=<id>] [--seed=<n>] [--json]
 *      [--hold-publish] [--blessing-cost=<mult>]
 * Ex.: npm run sim -- 8 3
 *      npm run sim -- 8 3 --rule=noClicks
 *      npm run sim -- 8 3 --seed=42 --json
 *      npm run sim -- 48 3 --hold-publish --blessing-cost=0.5
 *
 * `--hold-publish` segura a publicação da saga, que zera bênçãos e Destino, para
 * medir quanto tempo a árvore de 47 bênçãos leva para ser comprada inteira.
 * `--blessing-cost=<mult>` escala os custos só nesta simulação, para comparar
 * curvas antes de mexer em data/gameData.ts.
 * `--prestige-every=<min>` troca a política de reset por um ritmo fixo: reseta a
 * cada N minutos com pelo menos 1 Destino, como um jogador que joga em blocos.
 */
import {
  CAMPAIGN_RULES,
  MESA_ENXUTA_TYPE_LIMIT,
  PUBLISH_MIN_CAMPAIGNS,
  addResource,
  advanceGame,
  affordableUpgrades,
  applyAchievements,
  applyCampaignStart,
  buildingCost,
  createInitialState,
  finishResearch,
  getClickValue,
  getFateGain,
  getLegendGain,
  getProduction,
  getReadyResearch,
  grantArtificerDice,
  prestigeReset,
  publishReset,
  startResearch,
  tryBuyBuilding,
  tryBuyPrestige,
  tryBuyUpgrade,
} from '../src/utils/game';
import { buildingsData, prestigeUpgradesData, researchData } from '../src/data/gameData';
import { formatNumber, formatTime } from '../src/utils/format';

const HOURS = Math.max(0.25, Number(process.argv[2] ?? 8));
const CLICKS_PER_SECOND = Math.max(0, Number(process.argv[3] ?? 3));
/** Passo da simulação, em segundos de jogo. */
const DT = 2;
/** Decide compras a cada N segundos simulados. */
const DECISION_EVERY = 10;
/** Compras de construção por decisão (cada uma reavalia o custo/benefício). */
const MAX_BUILDINGS_PER_DECISION = 5;
/** Reset só quando rende pelo menos este Destino. */
const PRESTIGE_MIN_FATE = 3;
/** Salto mínimo entre decisões para contar como ponto morto. */
const DEAD_ZONE_MIN_SECONDS = 180;
/** `--rule=<id>` joga a campanha inteira com uma regra ativa. */
const RULE_ARG = process.argv.find((arg) => arg.startsWith('--rule='))?.slice('--rule='.length) ?? null;
const RULE = RULE_ARG ? CAMPAIGN_RULES.find((entry) => entry.id === RULE_ARG) ?? null : null;
const SEED_ARG = process.argv.find((arg) => arg.startsWith('--seed='))?.slice('--seed='.length) ?? null;
const SEED = SEED_ARG === null ? null : Number(SEED_ARG);
const JSON_OUTPUT = process.argv.includes('--json');
/** Mantém a saga viva para medir a árvore de bênçãos inteira. */
const HOLD_PUBLISH = process.argv.includes('--hold-publish');
/** Multiplicador de custo das bênçãos, só para comparar cenários. */
const BLESSING_COST_ARG = process.argv.find((arg) => arg.startsWith('--blessing-cost='))?.split('=')[1];
const BLESSING_COST_MULT = Math.max(0.05, Number(BLESSING_COST_ARG ?? 1) || 1);
/** Ritmo fixo de reset em minutos; null mantém a política de 10% do Destino vitalício. */
const PRESTIGE_EVERY_ARG = process.argv.find((arg) => arg.startsWith('--prestige-every='))?.split('=')[1];
const PRESTIGE_EVERY = PRESTIGE_EVERY_ARG === undefined
  ? null
  : Math.max(1, Number(PRESTIGE_EVERY_ARG) || 20) * 60;
let lastPrestigeAt = 0;

/** Custo efetivo de uma bênção nesta simulação. */
function blessingCost(cost: number): number {
  return Math.max(1, Math.round(cost * BLESSING_COST_MULT));
}

/** PRNG determinístico: a mesma seed reproduz a mesma simulação. */
function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

if (SEED !== null) {
  if (!Number.isFinite(SEED)) {
    console.error('Seed inválida: use um número inteiro.');
    process.exit(1);
  }
  Math.random = mulberry32(SEED);
}
if (RULE_ARG && !RULE) {
  console.error(`Regra desconhecida: ${RULE_ARG}. Use uma de: ${CAMPAIGN_RULES.map((entry) => entry.id).join(', ')}`);
  process.exit(1);
}

/** Relógio simulado: pesquisa e tramas dependem de Date.now. */
let simNow = Date.now();
Date.now = () => simNow;

interface Milestone {
  at: number;
  label: string;
}

interface DeadZone {
  from: number;
  to: number;
}

let state = applyAchievements(grantArtificerDice(applyCampaignStart({
  ...createInitialState(),
  ...(RULE ? { activeRule: RULE.id, pendingRule: RULE.id } : {}),
})));
const milestones: Milestone[] = [];
const reached = new Set<string>();
const everBought = new Set<string>();
const boughtCount = new Map<string, number>();
let buildingsBought = 0;
let upgradesBought = 0;
let blessingsBought = 0;
let prestiges = 0;
let publications = 0;
/** Primeira vez que a loja mostrou cada construção. */
const firstSeen = new Map<string, number>();
/** Primeira e última compra de cada construção: mostra quando ela deixa de valer. */
const firstBuy = new Map<string, number>();
const lastBuy = new Map<string, number>();
/** Cada campanha concluída, com o tempo e o Destino que pagou. */
const campaignHistory: { at: number; gained: number; kind: 'campanha' | 'publicação' }[] = [];
/** Cada bênção comprada, em ordem, para medir o ritmo da árvore. */
const blessingLog: { at: number; id: string; name: string; cost: number }[] = [];
let fateSpent = 0;

function mark(id: string, label: string, condition: boolean): void {
  if (reached.has(id) || !condition) return;
  reached.add(id);
  milestones.push({ at: elapsed, label });
}

function totalBuildings(): number {
  return buildingsData.reduce((sum, building) => sum + (state.buildings[building.id] ?? 0), 0);
}

/** Compra a unidade com melhor retorno por custo, priorizando destravar ouro. */
function bestBuilding(): { id: string; cost: number } | null {
  const production = getProduction(state);
  const needGold = production.gold <= 0;
  // A regra bloqueia tipos novos; a política precisa ignorá-los em vez de
  // escolher um deles, ser recusada e desistir de comprar no ciclo inteiro.
  const atTypeCap = state.activeRule === 'fiveBuildings'
    && Object.values(state.buildings).filter((count) => count > 0).length >= MESA_ENXUTA_TYPE_LIMIT;

  let best: { id: string; cost: number; score: number } | null = null;
  for (const building of buildingsData) {
    if (!building.req(state)) continue;
    const owned = state.buildings[building.id] ?? 0;
    if (atTypeCap && owned === 0) continue;
    const cost = buildingCost(building.baseCost, owned);
    if (state[building.costRes] < cost) continue;

    const after = getProduction({ ...state, buildings: { ...state.buildings, [building.id]: owned + 1 } });
    const gain = {
      players: after.players - production.players,
      gold: after.gold - production.gold,
      inspiration: after.inspiration - production.inspiration,
      dice: after.dice - production.dice,
    };
    if (gain.players + gain.gold + gain.inspiration + gain.dice <= 0) continue;

    // Sem ouro nenhum, a primeira construção que produz ouro vale mais que a
    // melhor taxa de jogadores: sem ela, metade da loja fica inalcançável.
    const bootstrap = needGold && gain.gold > 0 ? 1e12 : 0;
    const score = bootstrap + (gain.players + gain.gold * 0.25 + gain.inspiration * 2 + gain.dice * 1.5) / cost;
    if (!best || score > best.score) best = { id: building.id, cost, score };
  }
  return best ? { id: best.id, cost: best.cost } : null;
}

function buyUpgrades(): boolean {
  let bought = false;
  for (let step = 0; step < 200; step += 1) {
    const ids = affordableUpgrades(state);
    if (ids.length === 0) break;
    const next = tryBuyUpgrade(state, ids[0]);
    if (!next) break;
    state = next;
    upgradesBought += 1;
    bought = true;
  }
  return bought;
}

function buyBlessings(): boolean {
  let bought = false;
  for (let step = 0; step < 20; step += 1) {
    const option = prestigeUpgradesData
      .filter((blessing) => !state.prestigeUpgradesBought.includes(blessing.id)
        && blessing.req(state)
        && state.fate >= blessingCost(blessing.cost))
      .sort((a, b) => blessingCost(b.cost) - blessingCost(a.cost))[0];
    if (!option) break;
    const cost = blessingCost(option.cost);
    const next = tryBuyPrestige(state, option.id, cost);
    if (!next) break;
    state = next;
    blessingsBought += 1;
    fateSpent += cost;
    blessingLog.push({ at: elapsed, id: option.id, name: option.name, cost });
    bought = true;
  }
  return bought;
}

function pumpResearch(): boolean {
  let bought = false;
  if (!state.research.active) {
    for (const project of researchData) {
      const next = startResearch(state, project.id);
      if (next) {
        state = next;
        bought = true;
        break;
      }
    }
  }
  const ready = getReadyResearch(state);
  if (ready) {
    state = finishResearch(state, ready.id);
    bought = true;
  }
  return bought;
}

function decide(): boolean {
  let bought = false;
  if (buyUpgrades()) bought = true;

  for (let step = 0; step < MAX_BUILDINGS_PER_DECISION; step += 1) {
    const pick = bestBuilding();
    if (!pick) break;
    const next = tryBuyBuilding(state, pick.id, 1);
    if (!next) break;
    state = next;
    everBought.add(pick.id);
    if (!firstBuy.has(pick.id)) firstBuy.set(pick.id, elapsed);
    lastBuy.set(pick.id, elapsed);
    boughtCount.set(pick.id, (boughtCount.get(pick.id) ?? 0) + 1);
    buildingsBought += 1;
    bought = true;
  }

  if (pumpResearch()) bought = true;
  if (buyBlessings()) bought = true;

  if (!HOLD_PUBLISH && getLegendGain(state) >= 1 && state.campaigns >= PUBLISH_MIN_CAMPAIGNS) {
    campaignHistory.push({ at: elapsed, gained: getLegendGain(state), kind: 'publicação' });
    state = publishReset(state);
    publications += 1;
    bought = true;
  } else {
    // Resetar a cada 10s destruiria o próprio relatório. O alvo cresce com o
    // Destino acumulado: só vale resetar quando o ganho passa de ~10% de tudo
    // o que já se ganhou na vida.
    const target = Math.max(PRESTIGE_MIN_FATE, Math.floor(state.fateEarned * 0.1));
    const ready = PRESTIGE_EVERY === null
      ? getFateGain(state) >= target
      : getFateGain(state) >= 1 && elapsed - lastPrestigeAt >= PRESTIGE_EVERY;
    if (ready) {
      campaignHistory.push({ at: elapsed, gained: getFateGain(state), kind: 'campanha' });
      state = applyAchievements(grantArtificerDice(prestigeReset(state)));
      prestiges += 1;
      lastPrestigeAt = elapsed;
      bought = true;
    }
  }

  return bought;
}

const totalSeconds = HOURS * 3600;
const deadZones: DeadZone[] = [];
let stalledSince: number | null = null;
let elapsed = 0;
let nextDecision = 0;

while (elapsed < totalSeconds) {
  elapsed += DT;
  simNow += DT * 1000;

  state = advanceGame(state, DT);
  for (const building of buildingsData) {
    if (!firstSeen.has(building.id) && building.req(state)) firstSeen.set(building.id, elapsed);
  }

  if (CLICKS_PER_SECOND > 0) {
    const next = { ...state };
    addResource(next, 'players', getClickValue(state) * CLICKS_PER_SECOND * DT);
    next.clicks = state.clicks + CLICKS_PER_SECOND * DT;
    state = next;
  }

  mark('firstBuilding', 'primeira construção', totalBuildings() >= 1);
  mark('players1k', '1 mil jogadores', state.playersEarned >= 1e3);
  mark('players1m', '1 milhão de jogadores', state.playersEarned >= 1e6);
  mark('advisor', 'Conselheiro liberado', state.advisorUnlocked || state.campaigns >= 1);
  mark('boss', 'primeira Mesa ao Vivo disponível', state.playersEarned >= 5000);
  mark('players1b', '1 bilhão de jogadores', state.playersEarned >= 1e9);
  mark('research', 'Centro de Pesquisa', state.prestigeUpgradesBought.includes('researchCenter'));
  mark('artificer', 'primeiro Dado de Artífice', state.artificerDice >= 1);
  mark('firstPrestige', 'primeira campanha', state.campaigns >= 1);
  mark('firstBlessing', 'primeira bênção', state.prestigeUpgradesBought.length >= 1);
  mark('players1t', '1 trilhão de jogadores', state.playersEarned >= 1e12);
  mark('firstLegend', 'primeira Lenda', state.legends >= 1);
  mark('firstPublish', 'primeira saga publicada', state.publicationsEarned >= 1);
  mark('players1q', '1 quatrilhão de jogadores', state.playersEarned >= 1e15);
  mark('allBlessings', 'árvore de bênçãos completa', state.prestigeUpgradesBought.length >= prestigeUpgradesData.length);

  if (elapsed >= nextDecision) {
    nextDecision = elapsed + DECISION_EVERY;
    state = applyAchievements(grantArtificerDice(state));
    const bought = decide();
    if (bought) {
      if (stalledSince !== null) {
        deadZones.push({ from: stalledSince, to: elapsed });
        stalledSince = null;
      }
    } else if (stalledSince === null) {
      stalledSince = elapsed;
    }
  }
}

if (stalledSince !== null) deadZones.push({ from: stalledSince, to: elapsed });

const production = getProduction(state);
const ownedBuildings = buildingsData
  .map((building) => ({ building, owned: state.buildings[building.id] ?? 0 }))
  .filter((entry) => entry.owned > 0)
  .sort((a, b) => b.owned - a.owned);

const summary = {
  hours: HOURS,
  clicksPerSecond: CLICKS_PER_SECOND,
  seed: SEED,
  rule: RULE?.id ?? null,
  holdPublish: HOLD_PUBLISH,
  blessingCostMult: BLESSING_COST_MULT,
  prestigeEveryMinutes: PRESTIGE_EVERY === null ? null : Math.round(PRESTIGE_EVERY / 60),
  milestones: milestones.map((milestone) => ({ at: milestone.at, label: milestone.label })),
  campaigns: campaignHistory.map((entry) => ({ at: entry.at, gained: entry.gained, kind: entry.kind })),
  prestiges,
  publications,
  final: {
    playersEarned: state.playersEarned,
    productionPlayers: production.players,
    productionGold: production.gold,
    diceEarned: state.diceEarned,
    productionDice: production.dice,
    campaigns: state.campaigns,
    legends: state.legends,
    blessings: state.prestigeUpgradesBought.length,
    fateEarned: state.fateEarned,
    fateSpent,
    blessingTimes: blessingLog.map((entry) => Math.round(entry.at)),
    missingBlessings: prestigeUpgradesData
      .filter((blessing) => !state.prestigeUpgradesBought.includes(blessing.id))
      .map((blessing) => ({
        name: blessing.name,
        cost: blessingCost(blessing.cost),
        available: blessing.req(state),
      })),
    achievements: state.achievements.length,
    shadowAchievements: state.shadowAchievements.length,
    playTime: state.playTime,
    buildings: totalBuildings(),
    ownedTypes: ownedBuildings.length,
    deadTime: deadZones.reduce((sum, zone) => sum + (zone.to - zone.from), 0),
  },
};

if (JSON_OUTPUT) {
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

console.log(`\nTabletop Tavern — simulação de ${HOURS}h (${CLICKS_PER_SECOND} cliques/s, passo ${DT}s)`);
if (SEED !== null) console.log(`Seed: ${SEED}`);
console.log(RULE ? `Regra ativa: ${RULE.name} (${RULE.restriction})\n` : 'Campanha livre\n');

console.log('Marcos');
if (milestones.length === 0) {
  console.log('  (nenhum marco alcançado)');
}
for (const milestone of milestones) {
  console.log(`  ${formatTime(milestone.at).padStart(10)}  ${milestone.label}`);
}

console.log('\nDesbloqueio das construções');
const unlockOrder = buildingsData
  .filter((building) => firstSeen.has(building.id))
  .sort((a, b) => (firstSeen.get(a.id) ?? 0) - (firstSeen.get(b.id) ?? 0));
for (const building of unlockOrder) {
  const unlockedAt = firstSeen.get(building.id) ?? 0;
  const boughtAt = firstBuy.get(building.id);
  const stoppedAt = lastBuy.get(building.id);
  console.log(
    `  ${formatTime(unlockedAt).padStart(10)}  ${building.name.padEnd(26)}`
    + (boughtAt === undefined
      ? 'nunca comprada'
      : `1ª compra ${formatTime(boughtAt)} · última ${formatTime(stoppedAt ?? 0)}`),
  );
}

console.log('\nCampanhas');
if (campaignHistory.length === 0) {
  console.log('  (nenhuma campanha concluída)');
}
const durations = campaignHistory.map((entry, index) => entry.at - (index === 0 ? 0 : campaignHistory[index - 1].at));
for (const [index, entry] of campaignHistory.entries()) {
  console.log(`  #${index + 1} ${formatTime(entry.at).padStart(10)}  +${entry.gained} Destino (${entry.kind}, ${formatTime(durations[index])})`);
}
if (durations.length >= 4) {
  const first = durations[0];
  const last = durations.slice(-3).reduce((sum, value) => sum + value, 0) / 3;
  const faster = first > 0 ? Math.round((1 - last / first) * 100) : 0;
  console.log(`  Aceleração: 1ª campanha em ${formatTime(first)}, média das 3 últimas em ${formatTime(last)} (${faster}% mais rápida)`);
}

console.log('\nBênçãos');
if (blessingLog.length === 0) {
  console.log('  (nenhuma comprada)');
}
for (const count of [1, 5, 10, 20, 30, 40, prestigeUpgradesData.length]) {
  const entry = blessingLog[count - 1];
  if (entry) console.log(`  #${String(count).padStart(2)}  ${formatTime(entry.at).padStart(10)}  ${entry.name} (${entry.cost} Destino)`);
}
const missing = prestigeUpgradesData.filter((blessing) => !state.prestigeUpgradesBought.includes(blessing.id));
if (missing.length > 0) {
  console.log(`  Faltaram ${missing.length}: ${missing.map((blessing) => `${blessing.name} (${blessingCost(blessing.cost)}, ${blessing.req(state) ? 'disponível' : 'bloqueada'})`).join(', ')}`);
}

console.log('\nEstado final');
console.log(`  Jogadores ganhos: ${formatNumber(state.playersEarned)}`);
console.log(`  Produção: ${formatNumber(production.players)} jogadores/s · ${formatNumber(production.gold)} ouro/s · ${formatNumber(production.dice)} dados/s`);
console.log(`  Dados ganhos: ${formatNumber(state.diceEarned)} · no caixa: ${formatNumber(state.dice)}`);
console.log(`  Campanhas: ${state.campaigns} (${prestiges} resets) · Lendas: ${state.legends} · Publicações: ${publications}`);
console.log(`  Bênçãos: ${state.prestigeUpgradesBought.length}/${prestigeUpgradesData.length} · Pesquisas: ${state.research.done.length}/${researchData.length}`);
console.log(`  Conquistas: ${state.achievements.length} · Tempo de jogo: ${formatTime(state.playTime)}`);
console.log(`  Construções: ${totalBuildings()} unidades em ${ownedBuildings.length} tipos (${buildingsBought} compras, ${upgradesBought} melhorias)`);

console.log('\nConstruções');
for (const entry of ownedBuildings) {
  console.log(`  ${String(entry.owned).padStart(5)}x  ${entry.building.name}`);
}

const neverBought = buildingsData.filter((building) => !everBought.has(building.id));
console.log(`\nNunca compradas (${neverBought.length}/${buildingsData.length})`);
console.log(neverBought.length === 0 ? '  (nenhuma)' : `  ${neverBought.map((building) => building.name).join(', ')}`);

const longest = deadZones
  .filter((zone) => zone.to - zone.from >= DEAD_ZONE_MIN_SECONDS)
  .sort((a, b) => (b.to - b.from) - (a.to - a.from))
  .slice(0, 5);
const stalled = deadZones.reduce((sum, zone) => sum + (zone.to - zone.from), 0);

console.log('\nPontos mortos (sem nenhuma compra possível)');
console.log(`  Total: ${formatTime(stalled)} (${Math.round((stalled / totalSeconds) * 100)}% do tempo simulado)`);
if (longest.length === 0) {
  console.log('  (nenhum trecho acima de 3 minutos)');
}
for (const zone of longest) {
  console.log(`  ${formatTime(zone.from)} → ${formatTime(zone.to)}  (${formatTime(zone.to - zone.from)})`);
}
console.log('');
