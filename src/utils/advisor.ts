import {
  BuildingData,
  GameState,
  PrestigeUpgradeData,
  ResourceType,
  UpgradeData,
} from '../types';
import {
  achievementsData,
  buildingsData,
  prestigeUpgradesData,
  studioData,
  synergyData,
  upgradesData,
} from '../data/gameData';
import {
  allSeedsData,
  buildingCost,
  getBuildingOutput,
  getWeakestBuildingType,
  MESA_ENXUTA_TYPE_LIMIT,
  getClickValue,
  getCrossbreed,
  getFateGain,
  getGardenIdeasPenalty,
  getGardenSlots,
  getLarvaDrain,
  getLarvaStored,
  getNextFatePlayers,
  getPlotStatus,
  getProduction,
  getReadyResearch,
  getResearchStatus,
  getSeedCost,
  getStudioLevel,
  hasResearchCenter,
  studioCost,
} from './game';
import { formatNumber, formatRate, formatTime } from './format';

export type AdvisorGoal =
  | 'general'
  | ResourceType
  | 'buildings'
  | 'blessings'
  | 'garden';

export type AdvisorTone = 'action' | 'warning' | 'insight';

export interface AdvisorTip {
  id: string;
  tone: AdvisorTone;
  title: string;
  text: string;
}

export interface AdvisorGoalData {
  id: AdvisorGoal;
  label: string;
  icon: string;
  hint: string;
}

export const ADVISOR_GOALS: AdvisorGoalData[] = [
  { id: 'general', label: 'Geral', icon: '/icons/lute.svg', hint: 'Um plano rápido para agora' },
  { id: 'players', label: 'Jogadores', icon: '/icons/players.svg', hint: 'Encher a taverna' },
  { id: 'gold', label: 'Ouro', icon: '/icons/gold.svg', hint: 'Pagar construções' },
  { id: 'inspiration', label: 'Ideias', icon: '/icons/inspiration.svg', hint: 'Estúdio e pesquisa' },
  { id: 'dice', label: 'Dados', icon: '/icons/dice.svg', hint: 'Rolagens e mesas' },
  { id: 'fate', label: 'Prestígio', icon: '/icons/fate.svg', hint: 'Destino e bênçãos' },
  { id: 'buildings', label: 'Construções', icon: '/icons/tavern.svg', hint: 'O que comprar e o que falta' },
  { id: 'blessings', label: 'Bênçãos', icon: '/icons/fate.svg', hint: 'Gastar Destino bem' },
  { id: 'garden', label: 'Grimório', icon: '/icons/scroll.svg', hint: 'Tramas, colheitas e cruzamentos' },
];

const GOAL_RATE: Record<ResourceType, string> = {
  players: 'jogadores/s',
  gold: 'ouro/s',
  inspiration: 'inspiração/s',
  dice: 'dados/s',
  fate: 'Destino/s',
};

const RESOURCE_LABEL: Record<ResourceType, string> = {
  players: 'jogadores',
  gold: 'ouro',
  dice: 'dados',
  inspiration: 'inspiração',
  fate: 'Destino',
};

const PRODUCTION_GOALS: ResourceType[] = ['players', 'gold', 'dice', 'inspiration', 'fate'];

const BUILDING_NAME = new Map(buildingsData.map((building) => [building.id, building.name]));

export function isAdvisorUnlocked(state: GameState): boolean {
  // Prestígio abre o Conselheiro; a flag gravada mantém saves antigos com ele.
  return state.advisorUnlocked || state.campaigns >= 1;
}

export interface AdvisorSituation {
  production: Record<ResourceType, number>;
  ownedTypes: number;
  totalBuildings: number;
  topBuilding: { name: string; units: number; share: number } | null;
  larvae: number;
  larvaDrain: number;
  larvaStored: number;
  pest: boolean;
  achievements: number;
  achievementsTotal: number;
  blessings: number;
  blessingsTotal: number;
  blessingsAffordable: number;
  campaigns: number;
  fateGain: number;
  nextFatePlayers: number;
  fateProgress: number;
  researchReady: string | null;
  researchActive: string | null;
  researchRemaining: number;
  researchNext: string | null;
  gardenReady: number;
  gardenEmpty: number;
  gardenGrowing: number;
  gardenNextSeconds: number;
  gardenHybrids: number;
  gardenPenalty: number;
}

export function getAdvisorSituation(state: GameState): AdvisorSituation {
  const production = getProduction(state);
  const owned = buildingsData.filter((building) => (state.buildings[building.id] ?? 0) > 0);
  const totalBuildings = owned.reduce((sum, building) => sum + (state.buildings[building.id] ?? 0), 0);

  let topBuilding: AdvisorSituation['topBuilding'] = null;
  for (const building of owned) {
    const output = getBuildingOutput(state, building).players ?? 0;
    const share = production.players > 0 ? output / production.players : 0;
    if (!topBuilding || share > topBuilding.share) {
      topBuilding = { name: building.name, units: state.buildings[building.id] ?? 0, share };
    }
  }

  const research = getResearchStatus(state);
  const ready = getReadyResearch(state);
  const slots = getGardenSlots(state);
  let gardenReady = 0;
  let gardenEmpty = 0;
  let gardenGrowing = 0;
  let gardenNextSeconds = Number.POSITIVE_INFINITY;
  let gardenHybrids = 0;

  for (let index = 0; index < slots; index += 1) {
    const status = getPlotStatus(state, index);
    if (!status) {
      gardenEmpty += 1;
      continue;
    }
    if (status.mature) {
      gardenReady += 1;
      if (getCrossbreed(state, index)) gardenHybrids += 1;
    } else {
      gardenGrowing += 1;
      gardenNextSeconds = Math.min(gardenNextSeconds, status.secondsLeft);
    }
  }

  const nextFatePlayers = getNextFatePlayers(state);
  const blessingsAffordable = prestigeUpgradesData.filter(
    (blessing) => !state.prestigeUpgradesBought.includes(blessing.id)
      && blessing.req(state)
      && state.fate >= blessing.cost,
  ).length;

  return {
    production,
    ownedTypes: owned.length,
    totalBuildings,
    topBuilding,
    larvae: state.larvae.length,
    larvaDrain: getLarvaDrain(state),
    larvaStored: getLarvaStored(state),
    pest: state.pest !== null,
    achievements: state.achievements.length,
    achievementsTotal: achievementsData.length,
    blessings: state.prestigeUpgradesBought.length,
    blessingsTotal: prestigeUpgradesData.length,
    blessingsAffordable,
    campaigns: state.campaigns,
    fateGain: getFateGain(state),
    nextFatePlayers,
    fateProgress: nextFatePlayers > 0 ? Math.min(1, state.playersEarned / nextFatePlayers) : 1,
    researchReady: ready?.name ?? null,
    researchActive: research.active?.name ?? null,
    researchRemaining: research.remaining,
    researchNext: research.next?.name ?? null,
    gardenReady,
    gardenEmpty,
    gardenGrowing,
    gardenNextSeconds,
    gardenHybrids,
    gardenPenalty: getGardenIdeasPenalty(state),
  };
}

interface PurchaseOption {
  building: BuildingData;
  owned: number;
  cost: number;
  gain: number;
  bank: number;
  wait: number;
  payback: number | null;
}

/** Compra recomendada, já no formato que o painel lateral precisa. */
export interface AdvisorPurchase {
  buildingId: string;
  name: string;
  cost: number;
  resource: ResourceType;
  affordable: boolean;
  gain: number;
  wait: number;
}

export function getAdvisorPurchase(state: GameState): AdvisorPurchase | null {
  const option = bestPurchase(state, 'players');
  if (!option) return null;
  return {
    buildingId: option.building.id,
    name: option.building.name,
    cost: option.cost,
    resource: option.building.costRes,
    affordable: option.bank >= option.cost,
    gain: option.gain,
    wait: option.wait,
  };
}

/** Best next unit for a resource: largest affordable gain, else the one closest to affordable. */
function bestPurchase(state: GameState, goal: ResourceType): PurchaseOption | null {
  const production = getProduction(state);
  const current = production[goal];
  const options: PurchaseOption[] = [];

  for (const building of buildingsData) {
    if ((building.yield[goal] ?? 0) <= 0) continue;
    if (!building.req(state)) continue;

    const owned = state.buildings[building.id] ?? 0;
    const cost = buildingCost(building.baseCost, owned);
    const after = getProduction({
      ...state,
      buildings: { ...state.buildings, [building.id]: owned + 1 },
    })[goal];
    const gain = after - current;
    if (gain <= 0) continue;

    const bank = state[building.costRes];
    const income = production[building.costRes];
    options.push({
      building,
      owned,
      cost,
      gain,
      bank,
      wait: bank >= cost ? 0 : income > 0 ? (cost - bank) / income : Number.POSITIVE_INFINITY,
      payback: building.costRes === goal ? cost / gain : null,
    });
  }

  if (options.length === 0) return null;

  const affordable = options.filter((option) => option.wait === 0);
  if (affordable.length > 0) {
    return affordable.reduce((best, option) => (option.gain > best.gain ? option : best));
  }

  const reachable = options.filter((option) => Number.isFinite(option.wait));
  if (reachable.length > 0) {
    return reachable.reduce((best, option) => (option.wait < best.wait ? option : best));
  }

  return options.reduce((best, option) => (option.cost < best.cost ? option : best));
}

interface PaybackOption {
  building: BuildingData;
  owned: number;
  cost: number;
  gain: number;
  resource: ResourceType;
  payback: number;
}

/** Cheapest self-financing unit: it pays its own price back in the resource it makes. */
function bestPayback(state: GameState): PaybackOption | null {
  const production = getProduction(state);
  let best: PaybackOption | null = null;

  for (const building of buildingsData) {
    if (!building.req(state)) continue;
    const resource = building.costRes;
    const owned = state.buildings[building.id] ?? 0;
    const cost = buildingCost(building.baseCost, owned);
    if (state[resource] < cost) continue;

    const before = production[resource];
    const after = getProduction({
      ...state,
      buildings: { ...state.buildings, [building.id]: owned + 1 },
    })[resource];
    const gain = after - before;
    if (gain <= 0) continue;

    const payback = cost / gain;
    if (!best || payback < best.payback) {
      best = { building, owned, cost, gain, resource, payback };
    }
  }

  return best;
}

function cleanHint(hint?: string): string {
  return (hint ?? '').replace(/\.+$/, '');
}

function ordinal(value: number): string {
  return `${value}ª`;
}

function purchaseTip(goal: ResourceType, option: PurchaseOption): AdvisorTip {
  const affordable = option.bank >= option.cost;
  const missing = Math.max(0, option.cost - option.bank);
  const costLabel = RESOURCE_LABEL[option.building.costRes];

  const wait = affordable
    ? 'Você já pode pagar.'
    : Number.isFinite(option.wait)
      ? `${missing === 1 ? 'Falta' : 'Faltam'} ${formatNumber(missing)}; no ritmo atual, cerca de ${formatTime(option.wait)}.`
      : `${missing === 1 ? 'Falta' : 'Faltam'} ${formatNumber(missing)} e ainda não há produção de ${costLabel} para estimar o tempo.`;

  const payback = option.payback !== null
    ? ` Só a produção extra paga esse custo em ${formatTime(option.payback)}.`
    : '';

  return {
    id: `purchase-${goal}`,
    tone: 'action',
    title: `Próxima compra: ${option.building.name}`,
    text: `A ${ordinal(option.owned + 1)} unidade custa ${formatNumber(option.cost)} ${costLabel} e soma +${formatRate(option.gain)} ${GOAL_RATE[goal]}. ${wait}${payback}`,
  };
}

function paybackTip(state: GameState, skipBuildingId?: string): AdvisorTip | null {
  const option = bestPayback(state);
  if (!option || option.building.id === skipBuildingId) return null;

  return {
    id: 'fast-payback',
    tone: 'insight',
    title: `Retorno mais rápido: ${option.building.name}`,
    text: `A ${ordinal(option.owned + 1)} unidade custa ${formatNumber(option.cost)} ${RESOURCE_LABEL[option.resource]}, soma +${formatRate(option.gain)} ${RESOURCE_LABEL[option.resource]}/s e se paga em ${formatTime(option.payback)}. É o menor retorno entre as construções que você já pode pagar.`,
  };
}

interface UpgradeOption {
  upgrade: UpgradeData;
  gain: number;
  percent: number;
}

/** The affordable upgrade that raises `goal` the most, measured on a throwaway copy. */
function bestUpgrade(state: GameState, goal: ResourceType): UpgradeOption | null {
  const current = getProduction(state)[goal];
  let best: UpgradeOption | null = null;

  for (const upgrade of upgradesData) {
    if (state.upgradesBought.includes(upgrade.id)) continue;
    if (!upgrade.req(state)) continue;
    if (state[upgrade.costRes] < upgrade.cost) continue;

    const draft: GameState = {
      ...state,
      buildings: { ...state.buildings },
      buildingMultipliers: { ...state.buildingMultipliers },
      upgradesBought: [...state.upgradesBought, upgrade.id],
      prestigeUpgradesBought: [...state.prestigeUpgradesBought],
      diceSet: [...state.diceSet],
      editorialUpgrades: [...state.editorialUpgrades],
      garden: [...state.garden],
    };
    upgrade.apply(draft);

    const gain = getProduction(draft)[goal] - current;
    if (gain <= 0) continue;
    const percent = current > 0 ? gain / current : 1;

    if (!best || percent > best.percent || (percent === best.percent && upgrade.cost < best.upgrade.cost)) {
      best = { upgrade, gain, percent };
    }
  }

  return best;
}

function upgradeTip(goal: ResourceType, option: UpgradeOption): AdvisorTip {
  const percent = Math.round(option.percent * 100);
  const scale = percent >= 1 ? ` (+${percent}%)` : '';

  return {
    id: `upgrade-${goal}`,
    tone: 'action',
    title: `Melhoria que mais rende: ${option.upgrade.name}`,
    text: `${option.upgrade.desc} Ela soma +${formatRate(option.gain)} ${GOAL_RATE[goal]}${scale} agora e custa ${formatNumber(option.upgrade.cost)} ${RESOURCE_LABEL[option.upgrade.costRes]}.`,
  };
}

function larvaTip(situation: AdvisorSituation): AdvisorTip {
  const percent = Math.round(situation.larvaDrain * 100);
  return {
    id: 'larvae',
    tone: 'warning',
    title: `${situation.larvae} larva${situation.larvae > 1 ? 's' : ''} na taverna`,
    text: `Elas seguram ${percent}% dos jogadores/s e já guardaram ${formatNumber(situation.larvaStored)}. Estourar devolve ${formatNumber(situation.larvaStored * 1.1)} de uma vez: o total é o mesmo com os 10% de juros, só que libera o ritmo agora.`,
  };
}

function pestTip(): AdvisorTip {
  return {
    id: 'pest',
    tone: 'warning',
    title: 'Goblin sugando jogadores',
    text: 'Enquanto ele estiver na taverna, a produção de jogadores cai 10%. São 5 cliques para expulsar; o baú paga até 10 minutos de produção e tem 15% de chance de dar um Dado de Artífice.',
  };
}

function curseTip(situation: AdvisorSituation): AdvisorTip | null {
  if (situation.gardenPenalty >= 0.999) return null;
  const cut = Math.round((1 - situation.gardenPenalty) * 100);
  return {
    id: 'cursed-plots',
    tone: 'warning',
    title: 'Tramas amaldiçoadas',
    text: `Elas cortam ${cut}% da inspiração/s enquanto crescem. Colher ou trocar essas páginas devolve o ritmo antes de investir em mais produção.`,
  };
}

function achievementTip(situation: AdvisorSituation): AdvisorTip | null {
  const remaining = situation.achievementsTotal - situation.achievements;
  if (remaining <= 0) return null;
  return {
    id: 'achievements',
    tone: 'insight',
    title: 'Conquistas ainda na mesa',
    text: `Você tem ${formatNumber(situation.achievements)} de ${formatNumber(situation.achievementsTotal)}. As ${formatNumber(remaining)} restantes valem até +${Math.round(remaining * 2)}% de produção global (ou +${Math.round(remaining * 4)}% com Fama Dobrada).`,
  };
}

function concentrationTip(state: GameState, goal: ResourceType): AdvisorTip | null {
  if (goal === 'fate') return null;
  const production = getProduction(state);
  if (production[goal] <= 0) return null;

  let top: { name: string; units: number; output: number } | null = null;
  for (const building of buildingsData) {
    const units = state.buildings[building.id] ?? 0;
    if (units <= 0) continue;
    const output = getBuildingOutput(state, building)[goal] ?? 0;
    if (!top || output > top.output) top = { name: building.name, units, output };
  }

  if (!top) return null;
  const share = top.output / production[goal];
  if (share < 0.45) return null;

  return {
    id: 'concentration',
    tone: 'insight',
    title: 'Onde está o seu motor',
    text: `${top.name} responde por ${Math.round(share * 100)}% da sua produção de ${RESOURCE_LABEL[goal]} com ${formatNumber(top.units)} unidade${top.units > 1 ? 's' : ''}. Melhorias e sinergias dela rendem mais que abrir uma construção nova.`,
  };
}

function goldTips(state: GameState): AdvisorTip[] {
  const blessing = prestigeUpgradesData.find((entry) => entry.id === 'goldFingers');
  if (!blessing || state.prestigeUpgradesBought.includes(blessing.id)) return [];

  const clickGold = getProduction(state).gold * 0.02;
  if (blessing.req(state)) {
    return [{
      id: 'gold-fingers',
      tone: state.fate >= blessing.cost ? 'action' : 'insight',
      title: `Dedos de Ouro (${blessing.cost} Destino)`,
      text: `Cada clique passaria a pagar 2% do seu ouro/s, ou seja ${formatNumber(clickGold)} de ouro agora. ${state.fate >= blessing.cost ? 'Você já tem Destino para comprar.' : `${blessing.cost - state.fate === 1 ? 'Falta' : 'Faltam'} ${formatNumber(blessing.cost - state.fate)} de Destino.`}`,
    }];
  }

  return [{
    id: 'gold-fingers-locked',
    tone: 'insight',
    title: 'Dedos de Ouro no horizonte',
    text: `A bênção que transforma 2% do ouro/s em clique custa ${blessing.cost} Destino e desbloqueia com ${cleanHint(blessing.reqHint) || 'mais campanhas'}.`,
  }];
}

function inspirationTips(state: GameState, situation: AdvisorSituation): AdvisorTip[] {
  const tips: AdvisorTip[] = [];
  const curse = curseTip(situation);
  if (curse) tips.push(curse);

  const fluxo = studioData.find((entry) => entry.id === 'fluxo');
  if (fluxo) {
    const level = getStudioLevel(state, fluxo.id);
    const cost = studioCost(fluxo, level);
    tips.push({
      id: 'studio-fluxo',
      tone: state.inspiration >= cost ? 'action' : 'insight',
      title: `Fluxo de Ideias nível ${level}`,
      text: `Cada nível dá +10% de inspiração. O próximo custa ${formatNumber(cost)} inspiração; ${state.inspiration >= cost ? 'você já pode comprar.' : `${cost - state.inspiration === 1 ? 'falta' : 'faltam'} ${formatNumber(cost - state.inspiration)}.`}`,
    });
  }

  return tips;
}

function diceTips(state: GameState): AdvisorTip[] {
  if (state.artificerDice <= 0) return [];
  return [{
    id: 'artificer',
    tone: 'action',
    title: `${formatNumber(state.artificerDice)} Dado${state.artificerDice > 1 ? 's' : ''} de Artífice parado${state.artificerDice > 1 ? 's' : ''}`,
    text: 'Cada nível de maestria dobra a produção de uma construção para sempre. Gaste no Artífice antes que o próximo relógio de 12h chegue.',
  }];
}

function researchCenterTips(state: GameState): AdvisorTip[] {
  const center = prestigeUpgradesData.find((entry) => entry.id === 'researchCenter');
  if (!center || hasResearchCenter(state)) return [];

  if (center.req(state)) {
    return [{
      id: 'research-center',
      tone: state.fate >= center.cost ? 'action' : 'insight',
      title: `Centro de Pesquisa (${center.cost} Destino)`,
      text: `Abre a linha de cinco projetos que termina em Fome Coletiva e nas larvas. ${state.fate >= center.cost ? 'Os requisitos estão cumpridos e você pode comprar.' : `${center.cost - state.fate === 1 ? 'Falta' : 'Faltam'} ${formatNumber(center.cost - state.fate)} de Destino.`}`,
    }];
  }

  return [{
    id: 'research-center-locked',
    tone: 'insight',
    title: 'Como destravar a pesquisa',
    text: `O Centro de Pesquisa custa ${center.cost} Destino e pede: ${cleanHint(center.reqHint) || 'campanha e construções'}.`,
  }];
}

function nextBlessingTip(state: GameState, includeAffordable = true): AdvisorTip | null {
  const available = prestigeUpgradesData
    .filter((entry) => !state.prestigeUpgradesBought.includes(entry.id) && entry.id !== 'researchCenter' && entry.req(state));
  // Sem impacto medido, a melhor compra é a bênção mais cara que cabe no saldo.
  // Com impacto medido, a dica vira o próximo alvo de economia (a mais barata
  // que ainda não dá para pagar), para não repetir uma compra óbvia.
  const affordable = available.filter((entry) => state.fate >= entry.cost);
  const blessing = includeAffordable
    ? affordable.sort((a, b) => b.cost - a.cost)[0] ?? available.sort((a, b) => a.cost - b.cost)[0]
    : available.filter((entry) => state.fate < entry.cost).sort((a, b) => a.cost - b.cost)[0];

  if (!blessing) return null;
  const affordableNow = state.fate >= blessing.cost;

  return {
    id: 'next-blessing',
    tone: affordableNow ? 'action' : 'insight',
    title: `Próxima bênção: ${blessing.name}`,
    text: `${blessing.desc} Custa ${blessing.cost} Destino; ${affordableNow ? 'você já pode comprar.' : `${blessing.cost - state.fate === 1 ? 'falta' : 'faltam'} ${formatNumber(blessing.cost - state.fate)}.`}`,
  };
}

interface BlessingOption {
  blessing: PrestigeUpgradeData;
  score: number;
  parts: string[];
}

/**
 * Measures what an affordable blessing actually does to the current taverna:
 * production per resource and click value are compared on a copy of the save.
 */
function bestBlessingImpact(state: GameState): BlessingOption | null {
  const before = getProduction(state);
  let best: BlessingOption | null = null;

  for (const blessing of prestigeUpgradesData) {
    if (state.prestigeUpgradesBought.includes(blessing.id)) continue;
    if (!blessing.req(state) || state.fate < blessing.cost) continue;

    const draft: GameState = {
      ...state,
      buildings: { ...state.buildings },
      buildingMultipliers: { ...state.buildingMultipliers },
      upgradesBought: [...state.upgradesBought],
      prestigeUpgradesBought: [...state.prestigeUpgradesBought, blessing.id],
      diceSet: [...state.diceSet],
      editorialUpgrades: [...state.editorialUpgrades],
      garden: [...state.garden],
    };
    blessing.apply(draft);
    const after = getProduction(draft);

    const parts: string[] = [];
    let score = 0;

    for (const resource of PRODUCTION_GOALS) {
      const oldRate = before[resource];
      const newRate = after[resource];
      if (newRate <= oldRate) continue;
      if (oldRate > 0) {
        const gain = (newRate - oldRate) / oldRate;
        score += gain;
        parts.push(`+${Math.round(gain * 100)}% ${RESOURCE_LABEL[resource]}`);
      } else {
        score += 1;
        parts.push(`+${formatRate(newRate)} ${RESOURCE_LABEL[resource]}/s`);
      }
    }

    const clickBefore = getClickValue(state);
    const clickAfter = getClickValue(draft);
    if (clickAfter > clickBefore && clickBefore > 0) {
      const gain = (clickAfter - clickBefore) / clickBefore;
      score += gain;
      parts.push(`+${Math.round(gain * 100)}% clique`);
    }

    if (parts.length === 0) continue;
    if (!best || score > best.score) {
      best = { blessing, score, parts };
    }
  }

  return best;
}

function blessingImpactTip(option: BlessingOption): AdvisorTip {
  return {
    id: 'blessing-impact',
    tone: 'action',
    title: `Bênção de maior impacto: ${option.blessing.name} (${option.blessing.cost} Destino)`,
    text: `${option.blessing.desc} Na sua taverna, isso vale ${option.parts.join(' · ')} agora.`,
  };
}

function resetTip(state: GameState, situation: AdvisorSituation): AdvisorTip {
  const missing = Math.max(0, situation.nextFatePlayers - state.playersEarned);
  const percent = missing <= 0 ? 100 : Math.min(99, Math.floor(situation.fateProgress * 100));
  const eta = situation.production.players > 0 ? missing / situation.production.players : Number.POSITIVE_INFINITY;

  if (situation.fateGain >= 1) {
    const wait = Number.isFinite(eta)
      ? ` Faltam ${formatNumber(missing)} jogadores (${percent}% do alvo); no ritmo atual, o próximo ponto chega em ~${formatTime(eta)} e o reset passaria a valer ${situation.fateGain + 1}.`
      : ` Você está em ${percent}% do alvo, mas sem produção de jogadores para estimar o próximo ponto.`;

    return {
      id: 'reset',
      tone: 'action',
      title: `Um reset agora vale ${formatNumber(situation.fateGain)} Destino`,
      text: `Resetar troca a campanha por ${formatNumber(situation.fateGain)} Destino e mantém bênçãos, dados, conquistas, Lendas e Estúdio.${wait}`,
    };
  }

  return {
    id: 'reset',
    tone: 'insight',
    title: 'Primeiro Destino ainda longe',
    text: `Faltam ${formatNumber(missing)} jogadores ganhos (${percent}% do alvo)${Number.isFinite(eta) ? `, cerca de ${formatTime(eta)} no ritmo atual` : ''}. O primeiro ponto exige 100 mil na campanha; até lá, o foco é produção.`,
  };
}

function fateTips(state: GameState, situation: AdvisorSituation): AdvisorTip[] {
  const tips: AdvisorTip[] = [resetTip(state, situation), ...researchCenterTips(state)];
  const impact = bestBlessingImpact(state);
  if (impact) tips.push(blessingImpactTip(impact));
  const next = nextBlessingTip(state, !impact);
  if (next && (!impact || !next.title.includes(impact.blessing.name))) tips.push(next);
  return tips;
}

function researchReadyTip(situation: AdvisorSituation): AdvisorTip | null {
  if (!situation.researchReady) return null;
  return {
    id: 'research-ready',
    tone: 'action',
    title: 'Pesquisa concluída',
    text: `"${situation.researchReady}" já terminou e espera coleta no Centro de Pesquisa.`,
  };
}

function gardenReadyTip(situation: AdvisorSituation): AdvisorTip | null {
  if (situation.gardenReady <= 0) return null;
  return {
    id: 'garden-ready',
    tone: 'action',
    title: `${situation.gardenReady} trama${situation.gardenReady > 1 ? 's' : ''} pronta${situation.gardenReady > 1 ? 's' : ''}`,
    text: 'Colher no Grimório não custa nada e algumas tramas pagam Destino direto. Se houver outra trama madura diferente ao lado, a colheita pode virar um híbrido.',
  };
}

function gardenTips(state: GameState, situation: AdvisorSituation): AdvisorTip[] {
  const tips: AdvisorTip[] = [];
  const ready = gardenReadyTip(situation);
  if (ready) tips.push(ready);

  if (situation.gardenGrowing > 0 && Number.isFinite(situation.gardenNextSeconds)) {
    tips.push({
      id: 'garden-next',
      tone: 'insight',
      title: 'Próxima colheita',
      text: `A trama mais adiantada fica pronta em ~${formatTime(situation.gardenNextSeconds)}.${situation.gardenHybrids > 0 ? ` Há ${situation.gardenHybrids} página${situation.gardenHybrids > 1 ? 's' : ''} pronta${situation.gardenHybrids > 1 ? 's' : ''} para cruzar com uma vizinha.` : ''}`,
    });
  }

  if (situation.gardenEmpty > 0) {
    const available = allSeedsData
      .filter((seed) => seed.req(state) && getSeedCost(state, seed) <= state.inspiration)
      .sort((a, b) => getSeedCost(state, b) - getSeedCost(state, a));
    const seed = available[0];

    if (seed) {
      const cost = getSeedCost(state, seed);
      tips.push({
        id: 'garden-empty',
        tone: 'action',
        title: `${situation.gardenEmpty} página${situation.gardenEmpty > 1 ? 's' : ''} vazia${situation.gardenEmpty > 1 ? 's' : ''}`,
        text: `A semente mais cara que cabe no seu saldo é ${seed.name}: ${formatNumber(cost)} inspiração e ${formatTime(seed.growSeconds)} de crescimento. Plantar agora usa uma página que ficaria parada.`,
      });
    } else {
      const nextSeed = allSeedsData
        .filter((entry) => entry.req(state))
        .sort((a, b) => getSeedCost(state, a) - getSeedCost(state, b))[0];
      if (nextSeed) {
        const cost = getSeedCost(state, nextSeed);
        tips.push({
          id: 'garden-empty',
          tone: 'insight',
          title: 'Páginas esperando semente',
          text: `A semente desbloqueada mais barata é ${nextSeed.name}, por ${formatNumber(cost)} inspiração; ${Math.max(0, cost - state.inspiration) === 1 ? 'falta' : 'faltam'} ${formatNumber(Math.max(0, cost - state.inspiration))} para plantar.`,
        });
      }
    }
  }

  if (situation.gardenHybrids > 0) {
    tips.push({
      id: 'garden-hybrids',
      tone: 'insight',
      title: situation.gardenHybrids > 1
        ? `${situation.gardenHybrids} cruzamentos disponíveis`
        : '1 cruzamento disponível',
      text: 'Duas tramas diferentes e maduras em páginas vizinhas podem gerar um híbrido na colheita — e os híbridos descobertos ficam para sempre.',
    });
  }

  const curse = curseTip(situation);
  if (curse) tips.push(curse);

  return tips;
}

function lockedBuildingTip(state: GameState): AdvisorTip | null {
  const locked = buildingsData.find((building) => !building.req(state));
  if (!locked) return null;
  return {
    id: 'locked-building',
    tone: 'insight',
    title: `Próxima construção: ${locked.name}`,
    text: `Ainda está bloqueada: ${cleanHint(locked.reqHint) || 'cumpra o requisito dela'}. Quando abrir, ela entra na sua lista de compras com o preço normal.`,
  };
}

function synergyTip(state: GameState): AdvisorTip | null {
  let closest: { name: string; bonus: number; missing: string } | null = null;

  for (const synergy of synergyData) {
    const missing = synergy.buildings.filter((id) => (state.buildings[id] ?? 0) <= 0);
    if (missing.length !== 1) continue;
    const building = buildingsData.find((entry) => entry.id === missing[0]);
    if (!building || !building.req(state)) continue;
    if (!closest || synergy.bonus > closest.bonus) {
      closest = {
        name: synergy.name,
        bonus: synergy.bonus,
        missing: BUILDING_NAME.get(missing[0]) ?? missing[0],
      };
    }
  }

  if (!closest) return null;
  return {
    id: 'synergy',
    tone: 'insight',
    title: `Sinergia a uma compra: ${closest.name}`,
    text: `Falta ${closest.missing} para ativar o conjunto, que dá +${Math.round(closest.bonus * 100)}% de produção global enquanto as três construções existirem.`,
  };
}

function mesaEnxutaTip(state: GameState): AdvisorTip | null {
  if (state.activeRule !== 'fiveBuildings') return null;
  const types = Object.values(state.buildings).filter((count) => count > 0).length;
  if (types < MESA_ENXUTA_TYPE_LIMIT) return null;
  const weakest = getWeakestBuildingType(state);
  if (!weakest) return null;

  return {
    id: 'mesa-enxuta',
    tone: 'action',
    title: `Mesa Enxuta cheia: troque ${weakest.name}`,
    text: `Ela é o tipo de menor contribuição agora (${Math.round(weakest.share * 100)}% da produção). Vender as ${weakest.owned} unidades devolve ${formatNumber(weakest.refund)} e abre uma vaga para um tipo novo. A loja tem o botão de venda sugerida.`,
  };
}

function buildingTips(state: GameState): AdvisorTip[] {
  const tips: AdvisorTip[] = [];
  const mesa = mesaEnxutaTip(state);
  if (mesa) tips.push(mesa);
  const purchase = bestPurchase(state, 'players');
  if (purchase) tips.push(purchaseTip('players', purchase));
  const payback = paybackTip(state, purchase?.building.id);
  if (payback) tips.push(payback);

  const upgrade = bestUpgrade(state, 'players');
  if (upgrade) tips.push(upgradeTip('players', upgrade));

  const locked = lockedBuildingTip(state);
  if (locked) tips.push(locked);
  const synergy = synergyTip(state);
  if (synergy) tips.push(synergy);
  return tips;
}

function blessingTips(state: GameState, situation: AdvisorSituation): AdvisorTip[] {
  const tips: AdvisorTip[] = [resetTip(state, situation)];
  const impact = bestBlessingImpact(state);
  if (impact) tips.push(blessingImpactTip(impact));
  const next = nextBlessingTip(state, !impact);
  if (next && (!impact || !next.title.includes(impact.blessing.name))) tips.push(next);
  tips.push(...researchCenterTips(state));
  return tips;
}

function generalTips(state: GameState, situation: AdvisorSituation): AdvisorTip[] {
  const tips: AdvisorTip[] = [];

  if (situation.pest) tips.push(pestTip());
  if (situation.larvae > 0 && situation.larvaDrain > 0) tips.push(larvaTip(situation));
  const curse = curseTip(situation);
  if (curse) tips.push(curse);
  const research = researchReadyTip(situation);
  if (research) tips.push(research);
  const garden = gardenReadyTip(situation);
  if (garden) tips.push(garden);
  tips.push(...diceTips(state));
  const mesa = mesaEnxutaTip(state);
  if (mesa) tips.push(mesa);

  const upgrade = bestUpgrade(state, 'players');
  if (upgrade) tips.push(upgradeTip('players', upgrade));
  const purchase = bestPurchase(state, 'players');
  if (purchase) tips.push(purchaseTip('players', purchase));
  const locked = lockedBuildingTip(state);
  if (locked) tips.push(locked);
  tips.push(resetTip(state, situation));
  const achievements = achievementTip(situation);
  if (achievements) tips.push(achievements);

  return tips;
}

function limitTips(tips: AdvisorTip[], max = 5): AdvisorTip[] {
  const seen = new Set<string>();
  const result: AdvisorTip[] = [];
  for (const tip of tips) {
    if (seen.has(tip.id)) continue;
    seen.add(tip.id);
    result.push(tip);
  }
  return result.slice(0, max);
}

/**
 * Deterministic advice: no model, no network. The same save and goal always
 * produce the same tips, with the current numbers interpolated.
 */
export function buildAdvice(state: GameState, goal: AdvisorGoal): AdvisorTip[] {
  const situation = getAdvisorSituation(state);

  if (goal === 'general') {
    return limitTips(generalTips(state, situation));
  }

  if (goal === 'buildings') {
    return limitTips(buildingTips(state));
  }

  if (goal === 'blessings') {
    return limitTips(blessingTips(state, situation));
  }

  if (goal === 'garden') {
    return limitTips(gardenTips(state, situation));
  }

  const tips: AdvisorTip[] = [];

  if (goal === 'players' || goal === 'fate') {
    if (situation.pest) tips.push(pestTip());
    if (situation.larvae > 0 && situation.larvaDrain > 0) tips.push(larvaTip(situation));
  }

  if (goal === 'fate') {
    tips.push(...fateTips(state, situation));
  } else {
    const purchase = bestPurchase(state, goal);
    if (purchase) {
      tips.push(purchaseTip(goal, purchase));
    } else {
      const locked = buildingsData.find(
        (building) => (building.yield[goal] ?? 0) > 0 && !building.req(state),
      );
      tips.push({
        id: `no-purchase-${goal}`,
        tone: 'insight',
        title: `Sem construção de ${GOAL_RATE[goal]} disponível`,
        text: locked
          ? `A próxima fonte é ${locked.name}, que pede: ${cleanHint(locked.reqHint) || 'cumpra os requisitos dela'}. Até lá, melhorias e sinergias seguram o ritmo.`
          : `Nenhuma construção liberada aumenta ${GOAL_RATE[goal]} agora. Invista em melhorias, sinergias e bênçãos para destravar as próximas.`,
      });
    }

    const upgrade = bestUpgrade(state, goal);
    if (upgrade) tips.push(upgradeTip(goal, upgrade));
  }

  if (goal === 'gold') tips.push(...goldTips(state));
  if (goal === 'inspiration') tips.push(...inspirationTips(state, situation));
  if (goal === 'dice') tips.push(...diceTips(state));

  const research = researchReadyTip(situation);
  if (research) tips.push(research);

  if (situation.gardenReady > 0 && (goal === 'inspiration' || goal === 'fate')) {
    const ready = gardenReadyTip(situation);
    if (ready) tips.push(ready);
  }

  const concentration = concentrationTip(state, goal);
  if (concentration) tips.push(concentration);

  const achievements = achievementTip(situation);
  if (achievements) tips.push(achievements);

  return limitTips(tips);
}
