import {
  achievementsData,
  bossAffixLabels,
  buildingsData,
  bossData,
  diceSetData,
  familiarAurasData,
  festivalData,
  festivalTiersData,
  pantheonData,
  editorialData,
  gardenHybridsData,
  gardenSeedsData,
  hybridRecipes,
  goldenEffects,
  prestigeUpgradesData,
  questsData,
  researchData,
  studioData,
  synergyData,
  upgradesData,
} from '../data/gameData';
import {
  BossEncounter,
  Boost,
  BuildingData,
  CampaignRuleData,
  DailyObjectiveId,
  DailyState,
  FamiliarAuraData,
  FestivalData,
  FestivalTierData,
  BuyAmount,
  DieData,
  GameState,
  GardenPlot,
  GodData,
  GoldenEffect,
  Larva,
  Pest,
  Production,
  ResearchData,
  ResourceType,
  SeedData,
  StudioUpgradeData,
  SynergyData,
} from '../types';
import { shadowAchievementsData } from '../data/shadowAchievements';
import { milestoneTiers } from '../data/milestones';
import { formatNumber } from './format';

/** Cópia do save com que a sessão começou: rede de segurança se o principal quebrar. */
/** Versão do formato do save; sobe quando o payload muda de forma. */
/** Maior salto de tempo aplicado de uma vez (aba congelada, máquina dormindo). */
export const MAX_CATCHUP_SECONDS = 12 * 3600;
export const COST_GROWTH = 1.15;
export const ACHIEVEMENT_BONUS = 0.02;
export const SELL_REFUND = 0.5;
export const DICE_ROLL_COST = 10;
export const DAILY_REWARD_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const DAILY_REWARD_CYCLE = 7;

/** Um pedaço do prêmio diário: um piso fixo mais alguns segundos de produção. */
export interface DailyRewardPart {
  resource: ResourceType;
  /** Piso do prêmio, para a taverna vazia nunca pagar zero. */
  min: number;
  /** Segundos de produção atual somados ao piso (0 = prêmio fixo). */
  seconds: number;
}

export interface DailyRewardData {
  day: number;
  parts: DailyRewardPart[];
}

/**
 * Recompensas do ciclo diário; o dia 7 fecha o ciclo e volta ao 1. Cada dia vale
 * alguns minutos do que a taverna produz agora, então o prêmio continua valendo
 * no meio e no fim do jogo sem deixar de pagar um piso no começo.
 */
export const DAILY_REWARDS: DailyRewardData[] = [
  { day: 1, parts: [{ resource: 'players', min: 500, seconds: 300 }] },
  { day: 2, parts: [{ resource: 'gold', min: 50, seconds: 300 }] },
  { day: 3, parts: [{ resource: 'dice', min: 10, seconds: 300 }] },
  { day: 4, parts: [{ resource: 'inspiration', min: 2, seconds: 300 }] },
  { day: 5, parts: [{ resource: 'players', min: 5000, seconds: 900 }] },
  { day: 6, parts: [{ resource: 'gold', min: 500, seconds: 900 }] },
  {
    day: 7,
    parts: [
      { resource: 'fate', min: 1, seconds: 0 },
      { resource: 'players', min: 0, seconds: 1800 },
      { resource: 'gold', min: 0, seconds: 1800 },
    ],
  },
];

function resourceLabel(resource: ResourceType): string {
  return RESOURCES.find((entry) => entry.id === resource)?.label ?? resource;
}

/** Prêmio do dia com a produção atual; pedaços que arredondam para zero saem. */
export function getDailyRewardParts(
  state: GameState,
  day: number,
): { resource: ResourceType; amount: number }[] {
  const reward = DAILY_REWARDS[day - 1];
  if (!reward) return [];
  const production = getProduction(state);
  return reward.parts
    .map((part) => ({
      resource: part.resource,
      amount: Math.floor(Math.max(part.min, production[part.resource] * part.seconds)),
    }))
    .filter((part) => part.amount > 0);
}

/** Texto do prêmio para a interface, já calculado com a produção atual. */
export function getDailyRewardLabel(state: GameState, day: number): string {
  const parts = getDailyRewardParts(state, day);
  if (parts.length === 0) return 'recompensa';
  return parts
    .map((part) => `${formatNumber(part.amount)} ${resourceLabel(part.resource).toLowerCase()}`)
    .join(' + ');
}
/** Rolling with advantage costs this much more, unless the blessing makes it free. */
export const ADVANTAGE_COST_MULT = 2.5;
export const GARDEN_MAX_SLOTS = 9;
export const GARDEN_SPEEDUP_COST = 5;
export const GARDEN_SPEEDUP_SECONDS = 30;
/** Campanhas que a saga precisa antes de poder ser publicada. */
export const PUBLISH_MIN_CAMPAIGNS = 10;
/** Campanhas concluídas por Lenda ao publicar. */
export const CAMPAIGNS_PER_LEGEND = 5;
/** Cada Lenda vale +5% de produção e +10% de Destino, para sempre. */
export const LEGEND_PROD_BONUS = 0.05;
export const LEGEND_FATE_BONUS = 0.1;
/** Marco do Conselheiro: 5M de jogadores na campanha ou a primeira campanha concluída. */
/** Pontos da Editora que cada publicação de saga rende. */
export const PUBLICATIONS_PER_PUBLISH = 3;
/**
 * Destino passivo rende uma campanha a cada 12h: os bônus de produção (Panteão,
 * festival, familiar) entram em cima, mas a base continua pequena para o reset
 * ser a fonte principal no fim do jogo.
 */
export const FATE_YIELD_CAP_SECONDS = 12 * 3600;
/** Mesa ao Vivo (boss) timing, in seconds. */
export const BOSS_FIRST_DELAY = 90;
export const BOSS_INTERVAL_MIN = 240;
export const BOSS_INTERVAL_MAX = 480;
export const BOSS_DURATION = 45;
/** How many clicks a boss takes, so it is always a short fight. */
export const BOSS_HITS = 16;
/** Dados que custam Provocar (quebra escudo) e o Ritual do Mestre. */
export const BOSS_TAUNT_COST = 8;
export const BOSS_RITUAL_COST = 35;
/** Cada Provocar acumula foco: +30% de dano por foco, para sempre na mesa. */
export const BOSS_FOCUS_STEP = 0.3;
/** Escudo que o chefe Couraçado abre em cada fase, em fração do HP máximo. */
export const BOSS_PHASE_SHIELD = 0.25;
/** Ritual do Mestre: dano em múltiplos do ataque básico. */
export const BOSS_RITUAL_MULT = 6;
/** XP do familiar: nível N começa em 60·(N−1)² de XP. */
export const FAMILIAR_XP_PER_LEVEL = 60;
/** Curva atual do save; saves com curva menor são reescalados uma vez no load. */
export const FAMILIAR_CURVE_VERSION = 2;
export const FAMILIAR_MAX_LEVEL = 30;
export const FAMILIAR_XP_PER_SECOND = 0.25;
export const FAMILIAR_XP_CLICK = 0.5;
export const FAMILIAR_XP_HARVEST = 8;
export const FAMILIAR_XP_BOSS = 60;
export const FAMILIAR_XP_PRESTIGE = 200;
export const FAMILIAR_XP_PUBLISH = 500;
/** Pontos de festival que o simples ato de jogar rende por segundo. */
export const FESTIVAL_POINTS_PER_SECOND = 0.3;
/** Brinde: 2 minutos de produção de dados, com piso e teto para não virar 300 dados soltos. */
export const FESTIVAL_BRINDE_DICE_SECONDS = 120;
export const FESTIVAL_BRINDE_DICE_MIN = 15;
export const FESTIVAL_BRINDE_DICE_MAX = 120;
/** Assentos fixos do Panteão. */
export const PANTHEON_SLOTS = 2;
export const BOSS_MIN_PLAYERS = 5000;
export const BOSS_COMBO_STEP = 0.08;
/** Upper bound for one "Max" purchase, so the loop stays cheap. */
const MAX_BULK_BUY = 1000;
/** Dado de Artífice a cada 12 horas de jogo: raro, passivo e nunca perdido. */
export const ARTIFICER_INTERVAL_SECONDS = 12 * 3600;
/** Cada nível de maestria dobra a produção da construção, para sempre. */
export const MASTERY_MULTIPLIER = 2;
export const ARTIFICER_MAX_MASTERY = 5;
/** Cliques para expulsar o goblin e quanto ele suga da produção de jogadores. */
export const PEST_CLICKS = 5;
export const PEST_PLAYERS_PENALTY = 0.1;
export const PEST_FIRST_DELAY = 120000;
export const PEST_INTERVAL_MIN = 150000;
export const PEST_INTERVAL_MAX = 300000;
export const PEST_MIN_PLAYERS = 1000;
/** O baú do goblin para de crescer depois de 10 minutos. */
export const PEST_MAX_REWARD_MINUTES = 10;
/** Chance de o baú do goblin trazer um Dado de Artífice. */
export const PEST_ARTIFICER_CHANCE = 0.15;
/** Bênção que abre o Centro de Pesquisa. */
export const RESEARCH_CENTER_ID = 'researchCenter';
/** Projeto que liberta a Taverna Insaciável. */
export const RESEARCH_HUNGER_ID = 'fomeColetiva';
/** Larvas da Taverna Insaciável: até 8, cada uma suga 4% dos jogadores (multiplicativo). */
export const LARVA_MAX = 8;
export const LARVA_DRAIN = 0.04;
/** Estourar uma larva devolve o que ela guardou com 10% de juros. */
export const LARVA_PAYOUT = 1.1;
export const LARVA_FIRST_DELAY = 20000;
export const LARVA_SPAWN_MIN = 60000;
export const LARVA_SPAWN_MAX = 120000;

/* ------------------------------------------------------------------ */
/* fim de jogo: Contramestre, campanhas com regra e crônicas           */
/* ------------------------------------------------------------------ */

/** Contramestre age neste intervalo, em segundos. */
export const FOREMAN_INTERVAL_SECONDS = 15;
/** Dado só é rolado quando o custo não passa desta fração do saldo. */
export const FOREMAN_DICE_RESERVE = 10;
/** Ausência mínima para o Contramestre resolver uma Mesa ao Vivo sozinho. */
export const FOREMAN_OFFLINE_BOSS_MINUTES = 30;
export const FOREMAN_OFFLINE_BOSS_CAP = 3;
/** Cada regra conta no máximo este número de campanhas para o bônus. */
export const RULE_BONUS_CAP = 10;
export const CHRONICLE_MAX = 60;

/** Níveis do Contramestre, pagos em Lendas (que deixam de dar o bônus de +5%). */
export const FOREMAN_LEVELS: { level: number; cost: number; name: string; desc: string }[] = [
  {
    level: 1,
    cost: 1,
    name: 'Contramestre I',
    desc: 'Compra sozinho as melhorias que já cabem no seu saldo.',
  },
  {
    level: 2,
    cost: 3,
    name: 'Contramestre II',
    desc: 'Também compra a construção de melhor retorno por custo.',
  },
  {
    level: 3,
    cost: 6,
    name: 'Contramestre III',
    desc: 'Também cuida do Grimório: colhe tramas maduras e planta a melhor semente que cabe.',
  },
  {
    level: 4,
    cost: 10,
    name: 'Contramestre IV',
    desc: 'Também rola dados com folga no saldo e resolve até 3 Mesas ao Vivo por ausência longa.',
  },
];

/** Tipos simultâneos permitidos pela regra Mesa Enxuta. */
export const MESA_ENXUTA_TYPE_LIMIT = 6;

/** Regras opcionais de campanha: cada conclusão vale um bônus permanente. */
export const CAMPAIGN_RULES: CampaignRuleData[] = [
  {
    id: 'noClicks',
    name: 'Mãos Atadas',
    icon: '/icons/shield.svg',
    desc: 'A taverna vive sem a sua mão: cliques não rendem nada durante a campanha.',
    restriction: 'Cliques valem 0',
    prodBonus: 0.25,
    fateBonus: 0.05,
  },
  {
    id: 'fiveBuildings',
    name: 'Mesa Enxuta',
    icon: '/icons/tavern.svg',
    desc: 'Só seis tipos de construção podem existir ao mesmo tempo na campanha; vender um tipo inteiro abre espaço para outro.',
    restriction: 'Até 6 tipos de construção',
    prodBonus: 0.6,
    fateBonus: 0,
  },
  {
    id: 'noBlessings',
    name: 'Fé Nua',
    icon: '/icons/fate.svg',
    desc: 'Nenhuma bênção nova pode ser comprada enquanto a campanha durar.',
    restriction: 'Sem comprar bênçãos',
    prodBonus: 0.15,
    fateBonus: 0.2,
  },
];

export const RESOURCES: { id: ResourceType; label: string; short: string; icon: string }[] = [
  { id: 'players', label: 'Jogadores', short: 'Jogadores', icon: '/icons/players.svg' },
  { id: 'gold', label: 'Ouro', short: 'Ouro', icon: '/icons/gold.svg' },
  { id: 'dice', label: 'Dados', short: 'Dados', icon: '/icons/dice.svg' },
  { id: 'inspiration', label: 'Inspiração', short: 'Inspiração', icon: '/icons/inspiration.svg' },
  { id: 'fate', label: 'Destino', short: 'Destino', icon: '/icons/fate.svg' },
];

export const RESOURCE_IDS: ResourceType[] = RESOURCES.map((resource) => resource.id);

type EarnedKey = 'playersEarned' | 'goldEarned' | 'diceEarned' | 'inspirationEarned' | 'fateEarned';

export interface OfflineReport {
  seconds: number;
  gains: Production;
}

export interface PlotStatus {
  index: number;
  plot: GardenPlot;
  seed: SeedData;
  progress: number;
  mature: boolean;
  secondsLeft: number;
  synergy: boolean;
}

export function createEmptyProduction(): Production {
  return { players: 0, gold: 0, dice: 0, inspiration: 0, fate: 0 };
}

export function createInitialState(): GameState {
  return {
    players: 0, playersEarned: 0,
    gold: 0, goldEarned: 0,
    dice: 0, diceEarned: 0,
    inspiration: 0, inspirationEarned: 0,
    fate: 0, fateEarned: 0,
    clicks: 0, clickMultiplier: 1, globalMultiplier: 1,
    buildings: {}, buildingMultipliers: {},
    upgradesBought: [],
    campaigns: 0, campaignMultiplier: 1, prestigeUpgradesBought: [],
    bossesDefeated: 0,
    legends: 0, publications: 0, publicationsEarned: 0, editorialUpgrades: [],
    artificerDice: 0, artificerEarned: 0, masteryLevels: {},
    pest: null, pestsExpelled: 0,
    achievements: [],
    shadowAchievements: [],
    notation: 'short',
    highContrast: false,
    reducedMotion: false,
    advisorUnlocked: false,
    goldenDiceCollected: 0,
    diceRolls: 0,
    playTime: 0,
    lastSeen: Date.now(),
    activeBoosts: [],
    garden: [],
    plotsHarvested: 0,
    hybridSeeds: [],
    diceSet: ['d4'],
    equippedDie: 'd4',
    studioLevels: {},
    familiar: { xp: 0, aura: null, curve: FAMILIAR_CURVE_VERSION },
    festival: { month: currentMonthKey(), points: 0, claimed: [] },
    pantheon: [null, null],
    research: { active: null, startedAt: null, done: [] },
    larvae: [],
    larvaePopped: 0,
    soundOn: true,
    foreman: 0,
    activeRule: null,
    pendingRule: null,
    ruleCampaigns: {},
    chronicle: [],
    daily: { date: dailyKey(), clicks: 0, bosses: 0, harvests: 0, startedAt: null, bestMs: null, claimed: false },
    dailyBestMs: null,
    lastDailyReward: 0,
    dailyStreak: 0,
    questsCompleted: [],
    minigamePlays: 0,
  };
}

export interface DailyRewardStatus {
  canClaim: boolean;
  /** Dia do ciclo que será pago agora (1–7). */
  cycleDay: number;
  /** Dias já coletados no ciclo atual, para a interface. */
  claimedDays: number;
  /** Tempo até a próxima recompensa; 0 quando já pode coletar. */
  nextInMs: number;
}

/**
 * O ciclo diário é independente do desafio do dia. Perder mais de 48h zera a
 * sequência; depois do dia 7, o próximo resgate recomeça no dia 1.
 */
export function getDailyRewardStatus(state: GameState, now = Date.now()): DailyRewardStatus {
  const since = state.lastDailyReward > 0 ? Math.max(0, now - state.lastDailyReward) : Infinity;
  const expired = state.lastDailyReward > 0 && since > DAILY_REWARD_INTERVAL_MS * 2;
  const streak = expired ? 0 : Math.min(DAILY_REWARD_CYCLE, Math.max(0, state.dailyStreak));
  const canClaim = since >= DAILY_REWARD_INTERVAL_MS;
  const wrapped = streak >= DAILY_REWARD_CYCLE;
  const cycleDay = wrapped ? 1 : streak + 1;
  // Depois do dia 7, o ciclo só "vira" quando o próximo resgate fica pronto.
  const claimedDays = wrapped ? (canClaim ? 0 : DAILY_REWARD_CYCLE) : streak;
  return {
    canClaim,
    cycleDay,
    claimedDays,
    nextInMs: canClaim ? 0 : DAILY_REWARD_INTERVAL_MS - since,
  };
}

/** Coleta a recompensa do dia; devolve null quando ainda não está pronta. */
export function claimDailyReward(state: GameState, now = Date.now()): GameState | null {
  const status = getDailyRewardStatus(state, now);
  if (!status.canClaim) return null;
  const reward = DAILY_REWARDS[status.cycleDay - 1];
  if (!reward) return null;
  const next: GameState = {
    ...state,
    lastDailyReward: now,
    dailyStreak: status.cycleDay,
  };
  // O prêmio é calculado na hora do resgate: a taverna mais rica recebe mais.
  for (const part of getDailyRewardParts(state, status.cycleDay)) {
    addResource(next, part.resource, part.amount);
  }
  return applyAchievements(next);
}

/** Missões são resgatadas à mão e ficam concluídas para sempre. */
export function claimQuest(state: GameState, id: string): GameState | null {
  const quest = questsData.find((entry) => entry.id === id);
  if (!quest || !quest.req(state) || state.questsCompleted.includes(id)) return null;
  const next: GameState = {
    ...state,
    questsCompleted: [...state.questsCompleted, id],
  };
  quest.applyReward(next);
  return applyAchievements(next);
}

export function hasBlessing(state: GameState, id: string): boolean {
  return state.prestigeUpgradesBought.includes(id);
}

export function addResource(state: GameState, resource: ResourceType, amount: number): void {
  if (!Number.isFinite(amount) || amount === 0) return;
  state[resource] += amount;
  state[`${resource}Earned` as EarnedKey] += amount;
}

export function getCampaignBonus(state: GameState): number {
  const champion = hasBlessing(state, 'championOfFate') ? 1 + state.campaigns * 0.01 : 1;
  return state.campaignMultiplier * champion;
}

export function getFameBonus(state: GameState): number {
  const perAchievement = hasBlessing(state, 'fameBoost') ? ACHIEVEMENT_BONUS * 2 : ACHIEVEMENT_BONUS;
  return 1 + state.achievements.length * perAchievement;
}

export function getBoostProd(state: GameState): number {
  return state.activeBoosts.reduce((product, boost) => product * boost.prodMult, 1);
}

export function getBoostClick(state: GameState): number {
  return state.activeBoosts.reduce((product, boost) => product * boost.clickMult, 1);
}

export function getBoostDurationMult(state: GameState): number {
  return hasBlessing(state, 'goldenWeight') ? 1.5 : 1;
}

export function getStudioLevel(state: GameState, id: string): number {
  return state.studioLevels[id] ?? 0;
}

/** +5% global production per Rascunho Eterno level. */
export function getStudioProd(state: GameState): number {
  return 1 + 0.05 * getStudioLevel(state, 'rascunho');
}

/** +8% click power per Punho Criativo level. */
export function getStudioClick(state: GameState): number {
  return 1 + 0.08 * getStudioLevel(state, 'punho');
}

/** +10% inspiration production per Fluxo de Ideias level. */
export function getStudioInspiration(state: GameState): number {
  return 1 + 0.1 * getStudioLevel(state, 'fluxo');
}

/** +4% golden dice frequency per Sorte Escrita level. */
export function getStudioGolden(state: GameState): number {
  return 1 + 0.04 * getStudioLevel(state, 'sorte');
}

/** +5% trama growth speed per Roteiro Afiado level, capped at double speed. */
export function getStudioGrowth(state: GameState): number {
  return 1 + Math.min(1, 0.05 * getStudioLevel(state, 'roteiro'));
}

export function studioCost(upgrade: StudioUpgradeData, level: number): number {
  return Math.ceil(upgrade.baseCost * Math.pow(upgrade.growth, level));
}

export function getProdMultiplier(state: GameState): number {
  return state.globalMultiplier
    * getCampaignBonus(state)
    * getFameBonus(state)
    * getBoostProd(state)
    * getStudioProd(state)
    * getLegendProdBonus(state)
    * getSynergyBonus(state)
    * getEditoraProdBonus(state);
}

/* ------------------------------------------------------------------ */
/* Familiar, festivais e Panteão                                       */
/* ------------------------------------------------------------------ */

/** Familiar level: 1 at 0 XP, one more level every 60·(N−1)² XP. */
export function getFamiliarLevel(xp: number): number {
  const safe = Math.max(0, Number.isFinite(xp) ? xp : 0);
  return Math.min(FAMILIAR_MAX_LEVEL, 1 + Math.floor(Math.sqrt(safe / FAMILIAR_XP_PER_LEVEL)));
}

/** Total XP needed to reach the given level. */
export function getFamiliarLevelXp(level: number): number {
  const clamped = Math.max(1, Math.min(FAMILIAR_MAX_LEVEL, level));
  return FAMILIAR_XP_PER_LEVEL * (clamped - 1) ** 2;
}

export function getFamiliarProgress(state: GameState): {
  level: number;
  xp: number;
  intoLevel: number;
  needed: number;
  percent: number;
  maxed: boolean;
} {
  const xp = Math.max(0, state.familiar?.xp ?? 0);
  const level = getFamiliarLevel(xp);
  const maxed = level >= FAMILIAR_MAX_LEVEL;
  const start = getFamiliarLevelXp(level);
  const end = getFamiliarLevelXp(level + 1);
  const needed = maxed ? 0 : Math.max(1, end - start);
  const intoLevel = maxed ? needed : xp - start;
  return {
    level,
    xp,
    intoLevel,
    needed,
    percent: maxed ? 100 : Math.min(100, (intoLevel / needed) * 100),
    maxed,
  };
}

export function getFamiliarAura(state: GameState): FamiliarAuraData | null {
  const id = state.familiar?.aura;
  if (!id) return null;
  const aura = familiarAurasData.find((entry) => entry.id === id) ?? null;
  if (!aura || getFamiliarLevel(state.familiar.xp) < aura.unlockLevel) return null;
  return aura;
}

/** Active aura bonus, or null when no aura is chosen. */
export function getFamiliarBonus(state: GameState): { resource: ResourceType; mult: number } | null {
  const aura = getFamiliarAura(state);
  if (!aura) return null;
  const level = getFamiliarLevel(state.familiar.xp);
  const above = Math.max(0, level - aura.unlockLevel);
  return { resource: aura.resource, mult: 1 + aura.base + aura.perLevel * above };
}

export function addFamiliarXp(state: GameState, amount: number): GameState {
  if (!Number.isFinite(amount) || amount <= 0) return state;
  return { ...state, familiar: { ...state.familiar, xp: state.familiar.xp + amount } };
}

export function setFamiliarAura(state: GameState, auraId: string | null): GameState | null {
  if (auraId === null) return { ...state, familiar: { ...state.familiar, aura: null } };
  const aura = familiarAurasData.find((entry) => entry.id === auraId);
  if (!aura) return null;
  if (getFamiliarLevel(state.familiar.xp) < aura.unlockLevel) return null;
  return { ...state, familiar: { ...state.familiar, aura: auraId } };
}

/** YYYY-MM key for the real-world month, used to roll the festival over. */
export function currentMonthKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function getFestival(now = new Date()): FestivalData {
  return festivalData[now.getMonth()] ?? festivalData[0];
}

/** This month's festival progress, ignoring points from a previous month. */
export function getFestivalProgress(state: GameState, now = new Date()): { points: number; claimed: string[] } {
  const month = currentMonthKey(now);
  if (state.festival?.month !== month) return { points: 0, claimed: [] };
  return { points: state.festival.points, claimed: state.festival.claimed };
}

export function addFestivalPoints(state: GameState, amount: number, now = new Date()): GameState {
  if (!Number.isFinite(amount) || amount <= 0) return state;
  const month = currentMonthKey(now);
  const fresh = state.festival?.month === month
    ? state.festival
    : { month, points: 0, claimed: [] as string[] };
  return { ...state, festival: { ...fresh, points: fresh.points + amount } };
}

export function getPantheonGod(state: GameState, slot: number): GodData | null {
  const id = state.pantheon?.[slot];
  if (!id) return null;
  return pantheonData.find((god) => god.id === id) ?? null;
}

/** Combined production and click multipliers of both seated gods. */
export function getPantheonBonus(state: GameState): {
  production: Partial<Record<ResourceType, number>>;
  clickMult: number;
  gods: GodData[];
} {
  const production: Partial<Record<ResourceType, number>> = {};
  let clickMult = 1;
  const gods: GodData[] = [];
  for (let slot = 0; slot < PANTHEON_SLOTS; slot += 1) {
    const god = getPantheonGod(state, slot);
    if (!god) continue;
    gods.push(god);
    for (const [resource, mult] of Object.entries(god.production)) {
      const key = resource as ResourceType;
      production[key] = (production[key] ?? 1) * (mult ?? 1);
    }
    clickMult *= god.clickMult ?? 1;
  }
  return { production, clickMult, gods };
}

export function trySeatGod(state: GameState, godId: string, slot: number): GameState | null {
  if (slot < 0 || slot >= PANTHEON_SLOTS) return null;
  const god = pantheonData.find((entry) => entry.id === godId);
  if (!god || !god.req(state)) return null;
  // O mesmo deus não pode ocupar os dois assentos.
  const pantheon = [...state.pantheon];
  for (let index = 0; index < PANTHEON_SLOTS; index += 1) {
    if (pantheon[index] === godId) pantheon[index] = null;
  }
  pantheon[slot] = godId;
  return { ...state, pantheon };
}

export function clearPantheonSlot(state: GameState, slot: number): GameState | null {
  if (slot < 0 || slot >= PANTHEON_SLOTS) return null;
  const pantheon = [...state.pantheon];
  if (!pantheon[slot]) return null;
  pantheon[slot] = null;
  return { ...state, pantheon };
}

/** Claims one festival tier with this month's points. */
export function claimFestivalTier(
  state: GameState,
  tierId: string,
  now = new Date(),
): { state: GameState; message: string } | null {
  const tier = festivalTiersData.find((entry) => entry.id === tierId);
  if (!tier) return null;
  const progress = getFestivalProgress(state, now);
  if (progress.claimed.includes(tier.id) || progress.points < tier.points) return null;

  const next: GameState = {
    ...state,
    festival: {
      month: currentMonthKey(now),
      points: progress.points,
      claimed: [...progress.claimed, tier.id],
    },
  };

  if (tier.id === 'brinde') {
    const production = getProduction(state);
    const players = Math.max(production.players * 480, 5000);
    const dice = Math.round(Math.min(
      FESTIVAL_BRINDE_DICE_MAX,
      Math.max(FESTIVAL_BRINDE_DICE_MIN, production.dice * FESTIVAL_BRINDE_DICE_SECONDS),
    ));
    addResource(next, 'players', players);
    addResource(next, 'dice', dice);
    return { state: applyAchievements(next), message: `Brinde: ${formatNumber(players)} jogadores e ${formatNumber(dice)} dados.` };
  }
  if (tier.id === 'banquete') {
    const boosted = applyBoost(next, {
      id: 'festivalBanquete',
      name: 'Banquete do Festival',
      desc: 'Produção x4',
      prodMult: 4,
      clickMult: 1,
      timeLeft: 120,
    });
    addResource(boosted, 'fate', 2);
    return { state: applyAchievements(boosted), message: 'Banquete: produção x4 por 2 minutos e +2 Destino.' };
  }

  next.artificerDice += 1;
  addResource(next, 'fate', 5);
  return { state: applyAchievements(next), message: 'Coroa: +1 Dado de Artífice e +5 Destino.' };
}

/** Tier status for the festival panel. */
export function getFestivalTierStatus(
  state: GameState,
  now = new Date(),
): { tier: FestivalTierData; claimed: boolean; ready: boolean }[] {
  const progress = getFestivalProgress(state, now);
  return festivalTiersData.map((tier) => ({
    tier,
    claimed: progress.claimed.includes(tier.id),
    ready: progress.points >= tier.points && !progress.claimed.includes(tier.id),
  }));
}

export function getClickMultiplier(state: GameState, withTemporaryBoosts = true): number {
  return state.clickMultiplier
    * state.globalMultiplier
    * getCampaignBonus(state)
    * getFameBonus(state)
    * (withTemporaryBoosts ? getBoostClick(state) : 1)
    * getPantheonBonus(state).clickMult
    * (getFestival().clickMult ?? 1);
}

/** Adds a boost, or refreshes the timer when the same one is already running. */
export function applyBoost(state: GameState, boost: Boost): GameState {
  const running = state.activeBoosts.some((entry) => entry.id === boost.id);
  return {
    ...state,
    activeBoosts: running
      ? state.activeBoosts.map((entry) => (
        entry.id === boost.id ? { ...entry, timeLeft: Math.max(entry.timeLeft, boost.timeLeft) } : entry
      ))
      : [...state.activeBoosts, boost],
  };
}

/** Total output of one building type, per second, with every bonus applied. */
export function getBuildingOutput(state: GameState, building: BuildingData): Partial<Production> {
  const count = state.buildings[building.id] ?? 0;
  if (count <= 0) return {};
  const buildingMult = state.buildingMultipliers[building.id] ?? 1;
  const mult = getProdMultiplier(state) * count * buildingMult * getMasteryMultiplier(state, building.id);
  const output: Partial<Production> = {};
  for (const [resource, amount] of Object.entries(building.yield)) {
    output[resource as ResourceType] = (amount ?? 0) * mult;
  }
  return output;
}

/**
 * Teto de dados por segundo. O dado é a moeda miúda das rolagens (10 a
 * algumas centenas por ação), então a produção acima de DICE_INCOME_CAP cresce
 * em logaritmo em vez de acompanhar os multiplicadores de produção. Sem isso,
 * uma campanha avançada gerava bilhões de dados por segundo e o D20 ficava de
 * graça.
 */
export const DICE_INCOME_CAP = 1000;

export function softCapDiceIncome(income: number): number {
  if (!Number.isFinite(income) || income <= DICE_INCOME_CAP) return income;
  return DICE_INCOME_CAP * (1 + Math.log(income / DICE_INCOME_CAP));
}

export function getProduction(state: GameState): Production {
  const total = createEmptyProduction();
  for (const building of buildingsData) {
    const output = getBuildingOutput(state, building);
    for (const [resource, amount] of Object.entries(output)) {
      total[resource as ResourceType] += amount ?? 0;
    }
  }
  // Destino passivo: a taxa do teto é a própria base. Construções de Destino
  // somam pontos por campanha, não Destino por segundo.
  total.fate = getFateYieldCap(state);
  total.players *= getEditoraPlayersBonus(state);
  total.players *= getPestPenalty(state);
  total.players *= 1 - getLarvaDrain(state);
  total.gold *= getEditoraGoldBonus(state);
  total.dice *= getEditoraDiceBonus(state);
  // Dados ficam fora dos multiplicadores globais (panteão, festival, familiar e
  // regra da campanha): o dado é a moeda miúda das rolagens, não uma segunda
  // fonte de renda. Antes, no fim de jogo, ele passava de um bilhão por segundo
  // enquanto a rolagem custava dezenas.
  const diceByBuildings = total.dice;
  total.inspiration *= getStudioInspiration(state) * getGardenIdeasPenalty(state);
  const pantheon = getPantheonBonus(state).production;
  for (const resource of RESOURCE_IDS) total[resource] *= pantheon[resource] ?? 1;
  const festival = getFestival();
  for (const resource of RESOURCE_IDS) total[resource] *= festival.production[resource] ?? 1;
  const aura = getFamiliarBonus(state);
  if (aura) total[aura.resource] *= aura.mult;
  const ruleProd = getRuleProdBonus(state);
  if (ruleProd !== 1) {
    for (const resource of RESOURCE_IDS) total[resource] *= ruleProd;
  }
  total.dice = softCapDiceIncome(diceByBuildings);
  return total;
}

export function getFingerBonus(state: GameState): number {
  let bonus = 0;
  if (state.upgradesBought.includes('thousandFingers')) bonus += 0.01;
  if (state.upgradesBought.includes('silverFingers')) bonus += 0.05;
  if (state.upgradesBought.includes('godFingers')) bonus += 0.15;
  if (hasBlessing(state, 'fingerGod')) bonus += 0.05;
  return bonus;
}

export function getEquippedDie(state: GameState): DieData {
  return diceSetData.find((die) => die.id === state.equippedDie) ?? diceSetData[0];
}

/** Lowest d20 face that counts as a critical with the equipped die. */
export function getCritMin(state: GameState): number {
  const blessingThreshold = hasBlessing(state, 'critRange') ? 19 : 20;
  return Math.min(getEquippedDie(state).critMin, blessingThreshold);
}

export function getClickValue(state: GameState): number {
  // Regra Mãos Atadas: a campanha inteira sem cliques, em troca de bônus permanente.
  if (state.activeRule === 'noClicks') return 0;
  const base = getClickMultiplier(state) * getEquippedDie(state).clickMult * getStudioClick(state);
  const fingerBonus = getFingerBonus(state) * getProduction(state).players;
  return base + fingerBonus;
}

/** Gold gained per click from the Dedos de Ouro blessing. */
export function getGoldClickValue(state: GameState): number {
  if (!hasBlessing(state, 'goldFingers')) return 0;
  return getProduction(state).gold * 0.02;
}

export interface NextMilestone {
  buildingId: string;
  name: string;
  icon: string;
  resource: ResourceType;
  owned: number;
  target: number;
  cost: number;
  seconds: number | null;
}

/** Próximo marco de quantidade de uma construção já possuída. */
export function getNextBuildingMilestone(state: GameState): NextMilestone | null {
  const production = getProduction(state);
  const options: NextMilestone[] = [];

  buildingsData.forEach((building, index) => {
    const owned = state.buildings[building.id] ?? 0;
    if (owned <= 0) return;
    const target = milestoneTiers(index).find((tier) => tier > owned);
    if (!target) return;
    const missing = target - owned;
    const cost = bulkCost(building.baseCost, owned, missing);
    const income = production[building.costRes];
    options.push({
      buildingId: building.id,
      name: building.name,
      icon: building.icon,
      resource: building.costRes,
      owned,
      target,
      cost,
      seconds: income > 0 ? Math.max(0, cost - state[building.costRes]) / income : null,
    });
  });

  if (options.length === 0) return null;
  const reachable = options.filter((option) => option.seconds !== null);
  if (reachable.length > 0) {
    return reachable.reduce((best, option) => ((option.seconds ?? Infinity) < (best.seconds ?? Infinity) ? option : best));
  }
  return options.reduce((best, option) => (option.cost < best.cost ? option : best));
}

export interface WeakBuildingType {
  id: string;
  name: string;
  icon: string;
  owned: number;
  refund: number;
  /** Fração relativa da produção total que esse tipo segura. */
  share: number;
}

/**
 * Tipo que menos contribui para a produção atual. A Mesa Enxuta usa isto para
 * sugerir qual venda abre espaço sem tirar o motor principal da taverna.
 */
export function getWeakestBuildingType(state: GameState): WeakBuildingType | null {
  const total = getProduction(state);
  const resources = RESOURCE_IDS.filter((resource) => total[resource] > 0);
  const owned = buildingsData.filter((building) => (state.buildings[building.id] ?? 0) > 0);
  if (owned.length === 0) return null;

  const ranked = owned.map((building) => {
    const output = getBuildingOutput(state, building);
    let share = 0;
    for (const resource of resources) {
      share += (output[resource] ?? 0) / total[resource];
    }
    const count = state.buildings[building.id] ?? 0;
    return {
      id: building.id,
      name: building.name,
      icon: building.icon,
      owned: count,
      refund: sellRefund(building.baseCost, count, count),
      share: resources.length > 0 ? share / resources.length : 0,
    };
  });

  return ranked.reduce((weakest, option) => {
    if (option.share !== weakest.share) return option.share < weakest.share ? option : weakest;
    return option.owned < weakest.owned ? option : weakest;
  });
}

export function buildingCost(baseCost: number, owned: number): number {
  return Math.floor(baseCost * Math.pow(COST_GROWTH, owned));
}

export function bulkCost(baseCost: number, owned: number, amount: number): number {
  let total = 0;
  for (let i = 0; i < amount; i += 1) total += buildingCost(baseCost, owned + i);
  return total;
}

export function maxAffordable(baseCost: number, owned: number, bank: number): number {
  let count = 0;
  let total = 0;
  while (count < MAX_BULK_BUY) {
    const next = buildingCost(baseCost, owned + count);
    if (total + next > bank) break;
    total += next;
    count += 1;
  }
  return count;
}

/** Refund for selling `amount` units: half of what those units last cost. */
export function sellRefund(baseCost: number, owned: number, amount: number): number {
  const units = Math.min(amount, owned);
  if (units <= 0) return 0;
  return Math.floor(bulkCost(baseCost, owned - units, units) * SELL_REFUND);
}

/** Jogadores que uma campanha precisa somar por ponto de Destino. */
export const FATE_PLAYERS_PER_POINT = 100000;

/**
 * Destino por campanha cresce duas unidades por década: 100 mil jogadores valem
 * 2, 1 milhão vale 4, 10 milhões valem 6. A curva logarítmica impede que uma
 * campanha muito funda pague milhares de Destino de uma vez — a árvore de 47
 * bênçãos é uma meta de muitas campanhas, não de uma.
 */
/** +5% de produção global por Lenda publicada. */
export function getLegendProdBonus(state: GameState): number {
  return 1 + LEGEND_PROD_BONUS * state.legends;
}

/** +10% de Destino por Lenda publicada. */
export function getLegendFateBonus(state: GameState): number {
  return 1 + LEGEND_FATE_BONUS * state.legends;
}

/** Tipos distintos de construção de Destino que valem +1 ponto por campanha. */
export const FATE_BUILDINGS_PER_POINT = 3;
/** Teto do bônus de construções: a largura não pode engolir a profundidade da campanha. */
export const FATE_BUILDING_BONUS_CAP = 4;

/**
 * Bônus de Destino das construções: cada 3 tipos construídos somam +1 ponto ao
 * ganho de toda campanha, até +4. Conta uma vez por tipo, para multiplicar
 * cópias não virar uma máquina de Destino, e cresce devagar para que uma
 * campanha funda ainda pague mais que uma taverna completa e rasa.
 */
export function getFateBuildingBonus(state: GameState): number {
  const types = buildingsData.filter(
    (building) => building.givesFatePoint && (state.buildings[building.id] ?? 0) > 0,
  ).length;
  return Math.min(FATE_BUILDING_BONUS_CAP, Math.floor(types / FATE_BUILDINGS_PER_POINT));
}

/** Bênção do Amplificador + Lendas + Editora + regras, aplicadas ao ganho de Destino. */
function getFateGainMultiplier(state: GameState): number {
  return (hasBlessing(state, 'fateAmplifier') ? 1.25 : 1)
    * getLegendFateBonus(state)
    * getEditoraFateBonus(state)
    * getRuleFateBonus(state);
}

export function getFateGain(state: GameState): number {
  const players = Math.max(0, state.playersEarned);
  if (players < FATE_PLAYERS_PER_POINT) return 0;
  // O epsilon evita que uma potência exata (ex.: 1e6) caia para 0.999… e perca o ponto.
  const decades = Math.floor(Math.log10(players / FATE_PLAYERS_PER_POINT) + 1e-9) + 1;
  // Duas unidades por década: com o bônus de construções limitado a +4, a
  // profundidade da campanha volta a valer mais que apenas ter 12 tipos.
  const depth = decades * 2;
  // Os bônus multiplicam os pontos já calculados. Dentro do log, +25% de
  // Amplificador quase nunca virava um ponto a mais e a bênção não pagava.
  return Math.max(1, Math.floor((depth + getFateBuildingBonus(state)) * getFateGainMultiplier(state)));
}

/** Jogadores que a campanha atual precisa para o próximo ponto de Destino. */
export function getNextFatePlayers(state: GameState): number {
  const multiplier = getFateGainMultiplier(state);
  const targetDecades = Math.max(
    1,
    Math.ceil(((getFateGain(state) + 1) / multiplier - getFateBuildingBonus(state)) / 2),
  );
  return Math.ceil(FATE_PLAYERS_PER_POINT * 10 ** (targetDecades - 1));
}

/** Destino passivo por segundo: uma campanha a cada 12h, antes dos bônus de produção. */
export function getFateYieldCap(state: GameState): number {
  return getFateGain(state) / FATE_YIELD_CAP_SECONDS;
}

export function unlockDice(state: GameState): GameState {
  const missing = diceSetData.filter((die) => !state.diceSet.includes(die.id) && die.req(state));
  if (missing.length === 0) return state;
  return { ...state, diceSet: [...state.diceSet, ...missing.map((die) => die.id)] };
}

/**
 * Grava o desbloqueio do Conselheiro no save assim que o marco é alcançado,
 * para que uma nova campanha ou publicação não o leve embora.
 */
export function unlockAdvisor(state: GameState): GameState {
  if (state.advisorUnlocked) return state;
  // O Conselheiro é recompensa de prestígio: só depois da primeira campanha.
  if (state.campaigns < 1) return state;
  return { ...state, advisorUnlocked: true };
}

export function applyAchievements(state: GameState): GameState {
  const base = unlockAdvisor(unlockDice(state));
  const owned = new Set(base.achievements);
  const unlocked: string[] = [];
  for (const achievement of achievementsData) {
    if (!owned.has(achievement.id) && achievement.req(base)) {
      unlocked.push(achievement.id);
    }
  }
  const withNormal = unlocked.length === 0
    ? base
    : { ...base, achievements: [...base.achievements, ...unlocked] };

  // Conquistas-sombra são checadas depois das normais e nunca dão fama.
  const shadows = new Set(withNormal.shadowAchievements);
  const freshShadow = shadowAchievementsData
    .filter((achievement) => !shadows.has(achievement.id) && achievement.req(withNormal))
    .map((achievement) => achievement.id);
  return freshShadow.length === 0
    ? withNormal
    : { ...withNormal, shadowAchievements: [...withNormal.shadowAchievements, ...freshShadow] };
}

/** Buys one permanent level of an Estúdio de Ideias manuscript. */
export function tryBuyStudio(state: GameState, id: string): GameState | null {
  const upgrade = studioData.find((entry) => entry.id === id);
  if (!upgrade) return null;
  const level = getStudioLevel(state, id);
  const cost = studioCost(upgrade, level);
  if (state.inspiration < cost) return null;

  return applyAchievements({
    ...state,
    inspiration: state.inspiration - cost,
    studioLevels: { ...state.studioLevels, [id]: level + 1 },
  });
}

/** Equips a die that has already been collected. */
export function tryEquipDie(state: GameState, id: string): GameState | null {
  if (state.equippedDie === id) return null;
  if (!state.diceSet.includes(id) || !diceSetData.some((die) => die.id === id)) return null;
  return { ...state, equippedDie: id };
}

export function prestigeReset(state: GameState): GameState {
  const gained = getFateGain(state);
  const campaigns = state.campaigns + 1;
  const perCampaign = hasBlessing(state, 'eternalEcho') ? 0.15 : 0.1;
  const keptBuildings: Record<string, number> = {};
  // A campanha que termina agora paga o bônus da regra que valeu do início ao fim.
  const completedRule = state.activeRule;
  const ruleCampaigns = { ...state.ruleCampaigns };
  if (completedRule) {
    ruleCampaigns[completedRule] = Math.min(RULE_BONUS_CAP, (ruleCampaigns[completedRule] ?? 0) + 1);
  }

  if (hasBlessing(state, 'keeperOfStories')) {
    for (const [id, count] of Object.entries(state.buildings)) {
      const kept = Math.floor(count * 0.05);
      if (kept > 0) keptBuildings[id] = kept;
    }
  }

  const next: GameState = {
    ...createInitialState(),
    campaigns,
    campaignMultiplier: 1 + campaigns * perCampaign,
    advisorUnlocked: state.advisorUnlocked || campaigns >= 1,
    fate: state.fate + gained,
    // Lifetime total, so the Destino pill stays visible and achievements keep counting.
    fateEarned: state.fateEarned + gained,
    buildings: keptBuildings,
    prestigeUpgradesBought: [...state.prestigeUpgradesBought],
    bossesDefeated: state.bossesDefeated,
    legends: state.legends,
    publications: state.publications,
    publicationsEarned: state.publicationsEarned,
    editorialUpgrades: [...state.editorialUpgrades],
    // Maestria e Dados de Artífice são permanentes, como as Lendas.
    artificerDice: state.artificerDice,
    artificerEarned: state.artificerEarned,
    masteryLevels: { ...state.masteryLevels },
    pestsExpelled: state.pestsExpelled,
    achievements: [...state.achievements],
    shadowAchievements: [...state.shadowAchievements],
    notation: state.notation,
    highContrast: state.highContrast,
    reducedMotion: state.reducedMotion,
    diceSet: [...state.diceSet],
    equippedDie: state.equippedDie,
    studioLevels: { ...state.studioLevels },
    familiar: { ...state.familiar },
    festival: { month: state.festival.month, points: state.festival.points, claimed: [...state.festival.claimed] },
    pantheon: [...state.pantheon],
    research: {
      active: state.research.active,
      startedAt: state.research.startedAt,
      done: [...state.research.done],
    },
    larvaePopped: state.larvaePopped,
    goldenDiceCollected: state.goldenDiceCollected,
    diceRolls: state.diceRolls,
    plotsHarvested: state.plotsHarvested,
    hybridSeeds: [...state.hybridSeeds],
    playTime: state.playTime,
    soundOn: state.soundOn,
    foreman: state.foreman,
    activeRule: state.pendingRule,
    pendingRule: state.pendingRule,
    ruleCampaigns,
    chronicle: [...state.chronicle],
    daily: state.daily,
    dailyBestMs: state.dailyBestMs,
    lastDailyReward: state.lastDailyReward,
    dailyStreak: state.dailyStreak,
    questsCompleted: [...state.questsCompleted],
    minigamePlays: state.minigamePlays,
    lastSeen: Date.now(),
  };
  for (const id of next.prestigeUpgradesBought) {
    prestigeUpgradesData.find((upgrade) => upgrade.id === id)?.apply(next);
  }
  const logged = campaigns === 1 || campaigns % 10 === 0
    ? logChronicle(next, `campaign-${campaigns}`, '/icons/fate.svg', `Campanha ${campaigns} concluída (+${gained} Destino).`)
    : next;
  return applyCampaignStart(logged);
}

/* ------------------------------------------------------------------ */
/* publishing                                                          */
/* ------------------------------------------------------------------ */

/** Lendas que a saga atual rende ao ser publicada. */
export function getLegendGain(state: GameState): number {
  if (state.campaigns < PUBLISH_MIN_CAMPAIGNS) return 0;
  const legends = Math.floor(state.campaigns / CAMPAIGNS_PER_LEGEND);
  return legends + (hasEditorialUpgrade(state, 'epilogue') ? 1 : 0);
}

/** Campanhas que faltam para desbloquear a publicação. */
export function getCampaignsUntilPublish(state: GameState): number {
  return Math.max(0, PUBLISH_MIN_CAMPAIGNS - state.campaigns);
}

/** Campanhas que faltam para a próxima Lenda. */
export function getCampaignsUntilNextLegend(state: GameState): number {
  return Math.max(0, (getLegendGain(state) + 1) * CAMPAIGNS_PER_LEGEND - state.campaigns);
}

/**
 * Second prestige layer: everything the prestige reset clears also goes away
 * here, plus the blessings and the Destino themselves. Achievements, dice,
 * hybrids, Estúdio levels and Lendas survive forever.
 */
export function publishReset(state: GameState): GameState {
  const gained = getLegendGain(state);
  if (gained < 1) return state;

  const next: GameState = {
    ...createInitialState(),
    advisorUnlocked: state.advisorUnlocked || state.campaigns >= 1,
    legends: state.legends + gained,
    publications: state.publications + PUBLICATIONS_PER_PUBLISH,
    publicationsEarned: state.publicationsEarned + 1,
    editorialUpgrades: [...state.editorialUpgrades],
    artificerDice: state.artificerDice,
    artificerEarned: state.artificerEarned,
    masteryLevels: { ...state.masteryLevels },
    pestsExpelled: state.pestsExpelled,
    bossesDefeated: state.bossesDefeated,
    achievements: [...state.achievements],
    shadowAchievements: [...state.shadowAchievements],
    notation: state.notation,
    highContrast: state.highContrast,
    reducedMotion: state.reducedMotion,
    diceSet: [...state.diceSet],
    equippedDie: state.equippedDie,
    studioLevels: { ...state.studioLevels },
    familiar: { ...state.familiar },
    festival: { month: state.festival.month, points: state.festival.points, claimed: [...state.festival.claimed] },
    pantheon: [...state.pantheon],
    research: {
      active: state.research.active,
      startedAt: state.research.startedAt,
      done: [...state.research.done],
    },
    larvaePopped: state.larvaePopped,
    hybridSeeds: [...state.hybridSeeds],
    goldenDiceCollected: state.goldenDiceCollected,
    diceRolls: state.diceRolls,
    plotsHarvested: state.plotsHarvested,
    // Destino total é estatística vitalícia: publicar zera o saldo, não o histórico.
    fateEarned: state.fateEarned,
    playTime: state.playTime,
    soundOn: state.soundOn,
    foreman: state.foreman,
    activeRule: state.activeRule,
    pendingRule: state.pendingRule,
    ruleCampaigns: { ...state.ruleCampaigns },
    chronicle: [...state.chronicle],
    daily: state.daily,
    dailyBestMs: state.dailyBestMs,
    lastDailyReward: state.lastDailyReward,
    dailyStreak: state.dailyStreak,
    questsCompleted: [...state.questsCompleted],
    minigamePlays: state.minigamePlays,
    lastSeen: Date.now(),
  };
  const published = logChronicle(
    next,
    `publish-${state.publicationsEarned + 1}`,
    '/icons/crown.svg',
    `Saga publicada: +${gained} Lendas.`,
  );
  return applyCampaignStart(applyAchievements(published));
}

/* ------------------------------------------------------------------ */
/* purchases                                                           */
/* ------------------------------------------------------------------ */

export function tryBuyBuilding(state: GameState, id: string, amount: BuyAmount): GameState | null {
  const building = buildingsData.find((entry) => entry.id === id);
  if (!building) return null;
  const owned = state.buildings[id] ?? 0;
  const count = amount === 'max'
    ? maxAffordable(building.baseCost, owned, state[building.costRes])
    : amount;
  if (count <= 0) return null;
  // Regra Mesa Enxuta: um teto de tipos diferentes na campanha.
  if (state.activeRule === 'fiveBuildings' && owned === 0) {
    const types = Object.values(state.buildings).filter((value) => value > 0).length;
    if (types >= MESA_ENXUTA_TYPE_LIMIT) return null;
  }

  const cost = bulkCost(building.baseCost, owned, count);
  if (state[building.costRes] < cost) return null;

  const next: GameState = {
    ...state,
    buildings: { ...state.buildings, [id]: owned + count },
  };
  next[building.costRes] = state[building.costRes] - cost;
  return applyAchievements(next);
}

export function trySellBuilding(state: GameState, id: string, amount: BuyAmount): GameState | null {
  const building = buildingsData.find((entry) => entry.id === id);
  if (!building) return null;
  const owned = state.buildings[id] ?? 0;
  const units = amount === 'max' ? owned : Math.min(amount, owned);
  if (units <= 0) return null;

  const next: GameState = {
    ...state,
    buildings: { ...state.buildings, [id]: owned - units },
  };
  next[building.costRes] = state[building.costRes] + sellRefund(building.baseCost, owned, units);
  return next;
}

export function tryBuyUpgrade(state: GameState, id: string): GameState | null {
  const upgrade = upgradesData.find((entry) => entry.id === id);
  if (!upgrade || !upgrade.req(state)) return null;
  if (state.upgradesBought.includes(id) || state[upgrade.costRes] < upgrade.cost) return null;

  const next: GameState = {
    ...state,
    upgradesBought: [...state.upgradesBought, id],
    buildingMultipliers: { ...state.buildingMultipliers },
  };
  next[upgrade.costRes] = state[upgrade.costRes] - upgrade.cost;
  upgrade.apply(next);
  return applyAchievements(next);
}

export function tryBuyPrestige(state: GameState, id: string, cost: number): GameState | null {
  // Regra Fé Nua: a campanha inteira sem bênçãos novas.
  if (state.activeRule === 'noBlessings') return null;
  const blessing = prestigeUpgradesData.find((entry) => entry.id === id);
  if (!blessing) return null;
  if (state.fate < cost || state.prestigeUpgradesBought.includes(id)) return null;
  if (!blessing.req(state)) return null;

  const next: GameState = {
    ...state,
    fate: state.fate - cost,
    buildingMultipliers: { ...state.buildingMultipliers },
    garden: [...state.garden],
    prestigeUpgradesBought: [...state.prestigeUpgradesBought, id],
  };
  blessing.apply(next);
  return applyAchievements(next);
}

export function affordableUpgrades(state: GameState): string[] {
  return upgradesData
    .filter((upgrade) => !state.upgradesBought.includes(upgrade.id)
      && upgrade.req(state)
      && state[upgrade.costRes] >= upgrade.cost)
    .sort((a, b) => a.cost - b.cost)
    .map((upgrade) => upgrade.id);
}

/* ------------------------------------------------------------------ */
/* dice minigame                                                       */
/* ------------------------------------------------------------------ */

/**
 * The stake follows dice income: a roll costs about 15 seconds of dados, with
 * a floor of DICE_ROLL_COST. Tying it to the log of lifetime dice made the
 * stake lag orders of magnitude behind production, so the dice pile grew into
 * the millions with nothing to spend it on.
 */
export function getRollCost(state: GameState): number {
  const income = getProduction(state).dice;
  const base = Math.max(DICE_ROLL_COST, Math.round((income * 15) / 10) * 10);
  return hasBlessing(state, 'loadedDice') ? Math.round(base * 0.8) : base;
}

export function getAdvantageCost(state: GameState): number {
  if (hasBlessing(state, 'advantage')) return getRollCost(state);
  return Math.round(getRollCost(state) * ADVANTAGE_COST_MULT);
}

/** Promotes any roll inside the equipped die's crit range to a natural 20. */
export function resolveRoll(state: GameState, result: number): number {
  return result >= getCritMin(state) ? 20 : result;
}

export function rollGoldReward(result: number, production: Production, state?: GameState): number {
  const base = Math.max(result * 10, production.gold * 45);
  return state && hasBlessing(state, 'diceBounty') ? base * 3 : base;
}

export function diceRollMessage(result: number, goldReward: number): string {
  if (result === 1) return 'FALHA CRÍTICA! O Mestre ri e você não ganha nada.';
  if (result === 20) return 'CRÍTICO! +1 Destino, inspiração e produção x5 por 30s!';
  if (result >= 16) return 'Excelente! Bênção dos Dados: produção x3 por 20s!';
  if (result >= 11) return 'Bom! Uma ideia repentina: inspiração proporcional à sua produção.';
  return `Você ganhou ${formatNumber(goldReward)} de ouro.`;
}

/** Applies a D20 outcome. The dice were already paid for when the roll started. */
export function applyDiceRoll(state: GameState, result: number, goldReward: number): GameState {
  const next: GameState = {
    ...state,
    diceRolls: state.diceRolls + 1,
    minigamePlays: state.minigamePlays + 1,
  };
  const duration = getBoostDurationMult(state);
  if (result === 20) {
    addResource(next, 'fate', 1);
    addResource(next, 'inspiration', 5);
    return applyBoost(next, {
      id: 'crit',
      name: 'Crítico Perfeito',
      desc: 'Produção x5',
      prodMult: 5,
      clickMult: 1,
      timeLeft: Math.round(30 * duration),
    });
  }
  if (result >= 16) {
    return applyBoost(next, {
      id: 'roll',
      name: 'Bênção dos Dados',
      desc: 'Produção x3',
      prodMult: 3,
      clickMult: 1,
      timeLeft: Math.round(20 * duration),
    });
  }
  if (result >= 11) addResource(next, 'inspiration', Math.max(3, getProduction(state).inspiration * 20));
  else if (result >= 2) addResource(next, 'gold', goldReward);
  return applyAchievements(next);
}

/* ------------------------------------------------------------------ */
/* golden dice                                                         */
/* ------------------------------------------------------------------ */

export function getGoldenDuration(state: GameState): number {
  return hasBlessing(state, 'goldenMagnet') ? 21000 : 14000;
}

/** Spawn delay multiplier: lower is faster. */
export function getGoldenDelayMult(state: GameState): number {
  let mult = 1;
  if (state.upgradesBought.includes('radiantDice')) mult *= 0.5;
  if (hasBlessing(state, 'luckOfTavern')) mult *= 0.5;
  return mult / getEquippedDie(state).goldenMult / getStudioGolden(state) / (getFestival().goldenMult ?? 1);
}

export function getStormCount(state: GameState, base: number): number {
  return base + (hasBlessing(state, 'stormLord') ? 4 : 0);
}

function maybeFateFromGolden(state: GameState, next: GameState): void {
  if (hasBlessing(state, 'fateOfDice') && Math.random() < 0.1) addResource(next, 'fate', 1);
}

export function pickGoldenEffect(random: () => number = Math.random): GoldenEffect {
  const total = goldenEffects.reduce((sum, effect) => sum + effect.weight, 0);
  let roll = random() * total;
  for (const effect of goldenEffects) {
    roll -= effect.weight;
    if (roll <= 0) return effect;
  }
  return goldenEffects[0];
}

/** The most valuable building the player owns, used by the building special. */
export function pickBuildingSpecial(state: GameState, random: () => number = Math.random): string | null {
  const owned = buildingsData
    .filter((building) => (state.buildings[building.id] ?? 0) > 0)
    .sort((a, b) => b.baseCost - a.baseCost);
  if (owned.length === 0) return null;
  return owned[Math.floor(random() * owned.length)].id;
}

export function applyGoldenEffect(
  state: GameState,
  effect: GoldenEffect,
  targetBuildingId: string | null = null,
): GameState {
  const next: GameState = { ...state, goldenDiceCollected: state.goldenDiceCollected + 1 };
  maybeFateFromGolden(state, next);

  if (effect.duration > 0) {
    return applyAchievements(applyBoost(next, {
      id: effect.id,
      name: effect.name,
      desc: effect.desc,
      prodMult: effect.prodMult,
      clickMult: effect.clickMult,
      timeLeft: Math.round(effect.duration * getBoostDurationMult(state)),
    }));
  }

  if (effect.spawns) {
    // The storm pays out one die at a time; see collectStormDie.
    return applyAchievements(next);
  }

  if (effect.id === 'lucky') {
    const production = getProduction(state);
    addResource(next, 'players', state.players * 0.15 + Math.max(13, production.players * 90));
    addResource(next, 'gold', state.gold * 0.15 + Math.max(13, production.gold * 90));
    return applyAchievements(next);
  }

  if (effect.id === 'buildingSpecial' && targetBuildingId) {
    const building = buildingsData.find((entry) => entry.id === targetBuildingId);
    if (building) {
      const owned = state.buildings[building.id] ?? 0;
      const free = Math.min(15, Math.max(1, Math.ceil(owned * 0.1)));
      next.buildings = { ...state.buildings, [building.id]: owned + free };
      return applyAchievements(next);
    }
  }

  addResource(next, 'gold', Math.max(500, getProduction(state).gold * 600));
  addResource(next, 'dice', 25);
  addResource(next, 'inspiration', 5);
  addResource(next, 'fate', 1);
  return applyAchievements(next);
}

/** What one die of the golden storm pays out: half a minute of everything. */
export function stormDieReward(state: GameState): Production {
  const production = getProduction(state);
  return {
    players: Math.max(25, production.players * 30),
    gold: Math.max(25, production.gold * 30),
    dice: Math.max(5, production.dice * 30),
    inspiration: Math.max(3, production.inspiration * 30),
    fate: 0,
  };
}

/** One die of the golden storm. */
export function collectStormDie(state: GameState): GameState {
  const gains = stormDieReward(state);
  const next: GameState = { ...state, goldenDiceCollected: state.goldenDiceCollected + 1 };
  for (const resource of RESOURCE_IDS) addResource(next, resource, gains[resource]);
  maybeFateFromGolden(state, next);
  return applyAchievements(next);
}

/* ------------------------------------------------------------------ */
/* Grimório de Tramas (the garden)                                     */
/* ------------------------------------------------------------------ */

export function getGardenSlots(state: GameState): number {
  let slots = 4 + Math.min(4, Math.floor(state.campaigns / 2));
  if (hasBlessing(state, 'verdantMuse')) slots += 1;
  if (hasBlessing(state, 'manyPages')) slots += 2;
  if (hasEditorialUpgrade(state, 'concierge')) slots += 1;
  return Math.min(GARDEN_MAX_SLOTS, slots);
}

export function seedById(id: string): SeedData | undefined {
  return gardenSeedsData.find((seed) => seed.id === id)
    ?? gardenHybridsData.find((seed) => seed.id === id);
}

/** All tramas, base and hybrid, in palette order. */
export const allSeedsData: SeedData[] = [...gardenSeedsData, ...gardenHybridsData];

/** Orthogonal neighbours in the 3-column page grid. */
function neighbourIndices(index: number): number[] {
  const row = Math.floor(index / 3);
  const col = index % 3;
  const out: number[] = [];
  if (col > 0) out.push(index - 1);
  if (col < 2) out.push(index + 1);
  if (row > 0) out.push(index - 3);
  out.push(index + 3);
  return out;
}

/**
 * The hybrid this mature trama would produce: it needs a mature, different trama
 * on an orthogonally adjacent page. Curated pairs have their own seed; every
 * other combination falls back to Trama Cruzada.
 */
export function getCrossbreed(state: GameState, index: number, now = Date.now()): SeedData | null {
  const status = getPlotStatus(state, index, now);
  if (!status || !status.mature) return null;

  for (const other of neighbourIndices(index)) {
    const otherPlot = state.garden[other];
    if (!otherPlot || otherPlot.seedId === status.seed.id) continue;
    const otherStatus = getPlotStatus(state, other, now);
    if (!otherStatus || !otherStatus.mature) continue;

    const key = [status.seed.id, otherPlot.seedId].sort().join('+');
    const hybridId = hybridRecipes[key] ?? 'hybridCruzada';
    const hybrid = gardenHybridsData.find((seed) => seed.id === hybridId);
    if (hybrid) return hybrid;
  }
  return null;
}

/** True when an adjacent page holds the same trama: both grow and harvest better. */
export function getPlotSynergy(state: GameState, index: number): boolean {
  const plot = state.garden[index];
  if (!plot) return false;
  return neighbourIndices(index).some((other) => state.garden[other]?.seedId === plot.seedId);
}

export function getPlotStatus(state: GameState, index: number, now = Date.now()): PlotStatus | null {
  const plot = state.garden[index];
  if (!plot) return null;
  const seed = seedById(plot.seedId);
  if (!seed) return null;

  const synergy = getPlotSynergy(state, index);
  const speed = (hasBlessing(state, 'fastInk') ? 1.5 : 1)
    * (synergy ? 1.4 : 1)
    * getStudioGrowth(state);
  const total = seed.growSeconds * 1000;
  const grown = Math.max(0, now - plot.plantedAt) * speed;

  return {
    index,
    plot,
    seed,
    progress: Math.min(1, grown / total),
    mature: grown >= total,
    secondsLeft: Math.max(0, (total - grown) / speed / 1000),
    synergy,
  };
}

/**
 * Cursed tramas cut Idea production while they grow, so a big harvest has a
 * price beyond inspiration. The total is floored at 30% of the normal rate.
 */
export function getGardenIdeasPenalty(state: GameState, now = Date.now()): number {
  let penalty = 1;
  for (let index = 0; index < state.garden.length; index += 1) {
    const status = getPlotStatus(state, index, now);
    if (!status || status.mature) continue;
    if (status.seed.drawback) penalty *= 1 - status.seed.drawback.inspiration;
  }
  return Math.max(0.3, penalty);
}

/**
 * A trama price follows the harvest it pays: fixed costs would become pocket
 * change once Idea production grows, so the cost is the larger of the base
 * price and a slice of what the reward is worth in Idea-seconds.
 */
export function getSeedCost(state: GameState, seed: SeedData, ideasPerSecond?: number): number {
  const reward = seed.reward;
  const priceSeconds = reward.kind === 'resource'
    ? reward.seconds * 0.4
    : reward.kind === 'boost'
      ? reward.duration * 1.2
      : reward.amount * 30;
  const ideas = ideasPerSecond ?? getProduction(state).inspiration;
  const scaled = Math.ceil(ideas * priceSeconds);
  const cost = Math.max(seed.cost, scaled);
  return hasBlessing(state, 'freePages') ? Math.ceil(cost / 2) : cost;
}

export function tryPlantSeed(state: GameState, index: number, seedId: string): GameState | null {
  const seed = seedById(seedId);
  if (!seed || !seed.req(state)) return null;
  if (index < 0 || index >= getGardenSlots(state)) return null;
  if (state.garden[index]) return null;

  const cost = getSeedCost(state, seed);
  if (state.inspiration < cost) return null;

  const garden = [...state.garden];
  garden[index] = { seedId, plantedAt: Date.now() };
  return { ...state, inspiration: state.inspiration - cost, garden };
}

export function trySpeedPlot(state: GameState, index: number): GameState | null {
  const status = getPlotStatus(state, index);
  if (!status || status.mature) return null;
  if (state.dice < GARDEN_SPEEDUP_COST) return null;

  const garden = [...state.garden];
  garden[index] = { ...status.plot, plantedAt: status.plot.plantedAt - GARDEN_SPEEDUP_SECONDS * 1000 };
  return { ...state, dice: state.dice - GARDEN_SPEEDUP_COST, garden };
}

export function tryHarvestPlot(
  state: GameState,
  index: number,
  now = Date.now(),
): { state: GameState; message: string; hybrid?: SeedData } | null {
  const status = getPlotStatus(state, index, now);
  if (!status || !status.mature) return null;

  const { seed, synergy } = status;
  const harvestMult = (hasBlessing(state, 'richHarvest') ? 2 : 1) * (synergy ? 1.5 : 1);
  const next: GameState = {
    ...state,
    garden: [...state.garden],
    plotsHarvested: state.plotsHarvested + 1,
    daily: bumpDaily(state.daily, 'harvests'),
  };
  next.garden[index] = null;
  let message = '';
  let harvested = next;

  if (seed.reward.kind === 'resource') {
    const { resource, seconds, min } = seed.reward;
    const amount = Math.max(min, getProduction(state)[resource] * seconds) * harvestMult;
    addResource(next, resource, amount);
    const resourceName = RESOURCES.find((entry) => entry.id === resource)?.label ?? '';
    message = `${seed.name}: +${formatNumber(amount)} ${resourceName}${synergy ? ' (sinergia!)' : ''}`;
  } else if (seed.reward.kind === 'boost') {
    const duration = Math.round(seed.reward.duration * getBoostDurationMult(state)
      * (hasBlessing(state, 'richHarvest') ? 1.5 : 1) * (synergy ? 1.5 : 1));
    harvested = applyBoost(next, {
      id: `seed-${seed.id}`,
      name: seed.reward.name,
      desc: seed.desc,
      prodMult: seed.reward.prodMult,
      clickMult: seed.reward.clickMult,
      timeLeft: duration,
    });
    message = `${seed.name}: bônus ativo por ${duration}s${synergy ? ' (sinergia!)' : ''}`;
  } else {
    const amount = Math.max(1, Math.round(seed.reward.amount * harvestMult));
    addResource(next, 'fate', amount);
    message = `${seed.name}: +${formatNumber(amount)} Destino${synergy ? ' (sinergia!)' : ''}`;
  }

  // Crossbreeding: a mature, different neighbour unlocks a hybrid seed.
  const hybrid = getCrossbreed(state, index, now);
  if (hybrid && !state.hybridSeeds.includes(hybrid.id)) {
    const discovered = { ...harvested, hybridSeeds: [...state.hybridSeeds, hybrid.id] };
    message += ` · Novo híbrido: ${hybrid.name}!`;
    return {
      state: applyAchievements(logChronicle(discovered, `hybrid-${hybrid.id}`, hybrid.icon, `Híbrido descoberto: ${hybrid.name}.`)),
      message,
      hybrid,
    };
  }

  return { state: applyAchievements(harvested), message };
}

/* ------------------------------------------------------------------ */
/* campanhas com regra                                                 */
/* ------------------------------------------------------------------ */

export function getCampaignRule(id: string | null): CampaignRuleData | null {
  if (!id) return null;
  return CAMPAIGN_RULES.find((rule) => rule.id === id) ?? null;
}

function ruleCompletions(state: GameState, ruleId: string): number {
  return Math.min(RULE_BONUS_CAP, Math.max(0, Math.floor(state.ruleCampaigns[ruleId] ?? 0)));
}

/** Bônus de produção somado por todas as campanhas concluídas com regra. */
export function getRuleProdBonus(state: GameState): number {
  return 1 + CAMPAIGN_RULES.reduce(
    (sum, rule) => sum + ruleCompletions(state, rule.id) * rule.prodBonus,
    0,
  );
}

/** Bônus de Destino somado por todas as campanhas concluídas com regra. */
export function getRuleFateBonus(state: GameState): number {
  return 1 + CAMPAIGN_RULES.reduce(
    (sum, rule) => sum + ruleCompletions(state, rule.id) * rule.fateBonus,
    0,
  );
}

/** Escolhe a regra da próxima campanha; a campanha atual só muda no reset. */
export function setPendingCampaignRule(state: GameState, ruleId: string | null): GameState | null {
  if (ruleId !== null && !getCampaignRule(ruleId)) return null;
  if (state.pendingRule === ruleId) return null;
  return { ...state, pendingRule: ruleId };
}

/* ------------------------------------------------------------------ */
/* Contramestre (automação de fim de jogo)                             */
/* ------------------------------------------------------------------ */

export function getForemanNext(state: GameState): (typeof FOREMAN_LEVELS)[number] | null {
  return FOREMAN_LEVELS[state.foreman] ?? null;
}

/** Compra o próximo nível do Contramestre gastando Lendas. */
export function tryBuyForeman(state: GameState): GameState | null {
  const level = getForemanNext(state);
  if (!level || state.legends < level.cost) return null;
  return applyAchievements({
    ...state,
    legends: state.legends - level.cost,
    foreman: state.foreman + 1,
  });
}

/** Construção com melhor ganho de jogadores por custo que já cabe no saldo. */
function bestForemanBuilding(state: GameState): string | null {
  const current = getProduction(state).players;
  let best: { id: string; score: number } | null = null;
  for (const building of buildingsData) {
    if (!building.req(state)) continue;
    const owned = state.buildings[building.id] ?? 0;
    const cost = buildingCost(building.baseCost, owned);
    if (state[building.costRes] < cost) continue;
    const after = getProduction({
      ...state,
      buildings: { ...state.buildings, [building.id]: owned + 1 },
    }).players;
    const gain = after - current;
    if (gain <= 0) continue;
    const score = gain / cost;
    if (!best || score > best.score) best = { id: building.id, score };
  }
  return best?.id ?? null;
}

export interface ForemanResult {
  state: GameState;
  actions: string[];
}

/**
 * Um ciclo do Contramestre: compra melhorias e construções, cuida do Grimório
 * e rola dados com folga no saldo. Retorna null quando não há nada a fazer.
 */
export function foremanTick(state: GameState, random: () => number = Math.random): ForemanResult | null {
  if (state.foreman <= 0) return null;
  let next = state;
  const actions: string[] = [];

  let upgraded = false;
  for (let step = 0; step < 20; step += 1) {
    const ids = affordableUpgrades(next);
    if (ids.length === 0) break;
    const after = tryBuyUpgrade(next, ids[0]);
    if (!after) break;
    next = after;
    upgraded = true;
  }
  if (upgraded) actions.push('melhorias');

  if (next.foreman >= 2) {
    let bought = 0;
    for (let step = 0; step < 2; step += 1) {
      const id = bestForemanBuilding(next);
      if (!id) break;
      const after = tryBuyBuilding(next, id, 1);
      if (!after) break;
      next = after;
      bought += 1;
    }
    if (bought > 0) actions.push(`${bought} construção(ões)`);
  }

  if (next.foreman >= 3) {
    const slots = getGardenSlots(next);
    let harvested = 0;
    for (let index = 0; index < slots; index += 1) {
      if (!getPlotStatus(next, index)?.mature) continue;
      const result = tryHarvestPlot(next, index);
      if (!result) continue;
      next = result.state;
      harvested += 1;
    }
    if (harvested > 0) actions.push(`${harvested} trama(s)`);

    const empty = Array.from({ length: slots }, (_, index) => index).find((index) => !next.garden[index]);
    if (empty !== undefined) {
      const seed = allSeedsData
        .filter((entry) => entry.req(next) && getSeedCost(next, entry) <= next.inspiration)
        .sort((a, b) => getSeedCost(next, b) - getSeedCost(next, a))[0];
      if (seed) {
        const planted = tryPlantSeed(next, empty, seed.id);
        if (planted) {
          next = planted;
          actions.push(`plantou ${seed.name}`);
        }
      }
    }
  }

  if (next.foreman >= 4) {
    const cost = getRollCost(next);
    if (cost > 0 && next.dice >= cost * FOREMAN_DICE_RESERVE) {
      const roll = resolveRoll(next, Math.floor(random() * 20) + 1);
      const gold = rollGoldReward(roll, getProduction(next), next);
      next = applyDiceRoll({ ...next, dice: next.dice - cost }, roll, gold);
      actions.push(`rolou ${roll}`);
    }
  }

  if (actions.length === 0) return null;
  return { state: applyAchievements(next), actions };
}

/**
 * Contramestre IV resolve Mesas ao Vivo durante ausências longas: uma a cada
 * 30 minutos, no máximo 3, sem o bônus de pressa (a luta não foi jogada).
 */
export function applyForemanOfflineBosses(state: GameState, lastSeen: number, now = Date.now()): GameState {
  if (state.foreman < FOREMAN_LEVELS.length) return state;
  const minutes = Math.max(0, (now - lastSeen) / 60000);
  const wins = Math.min(FOREMAN_OFFLINE_BOSS_CAP, Math.floor(minutes / FOREMAN_OFFLINE_BOSS_MINUTES));
  if (wins <= 0) return state;

  let next = state;
  for (let win = 0; win < wins; win += 1) {
    next = applyBossVictory({ ...next, activeBoosts: [] }).state;
  }
  return logChronicle(
    next,
    `foreman-offline-${Math.floor(now / 3600000)}`,
    '/icons/artificer.svg',
    `O Contramestre resolveu ${wins} Mesa${wins > 1 ? 's' : ''} ao Vivo enquanto você estava fora.`,
  );
}

/* ------------------------------------------------------------------ */
/* Crônicas                                                            */
/* ------------------------------------------------------------------ */

export function logChronicle(state: GameState, id: string, icon: string, text: string): GameState {
  if (state.chronicle.some((entry) => entry.id === id)) return state;
  return {
    ...state,
    chronicle: [{ id, at: Date.now(), icon, text }, ...state.chronicle].slice(0, CHRONICLE_MAX),
  };
}

/* ------------------------------------------------------------------ */
/* Mesa do Dia (desafio determinístico, sem servidor)                  */
/* ------------------------------------------------------------------ */

export function dailyKey(now = Date.now()): string {
  const date = new Date(now);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function hashDayKey(key: string): number {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  }
  return hash >>> 0;
}

export interface DailyObjective {
  id: DailyObjectiveId;
  label: string;
  target: number;
}

export interface DailyChallenge {
  key: string;
  objectives: DailyObjective[];
}

const DAILY_LABELS: Record<DailyObjectiveId, string> = {
  clicks: 'cliques na taverna',
  bosses: 'Mesas ao Vivo vencidas',
  harvests: 'tramas colhidas',
};

/** Sempre os mesmos dois objetivos para a mesma data, em qualquer máquina. */
export function getDailyChallenge(now = Date.now()): DailyChallenge {
  const key = dailyKey(now);
  const seed = hashDayKey(key);
  const pool: DailyObjectiveId[] = ['clicks', 'bosses', 'harvests'];
  const start = seed % pool.length;
  const picked = [pool[start], pool[(start + 1) % pool.length]];
  const targets: Record<DailyObjectiveId, number> = {
    clicks: 120 + (seed % 201),
    bosses: 1 + ((seed >>> 3) % 2),
    harvests: 2 + ((seed >>> 5) % 4),
  };
  return {
    key,
    objectives: picked.map((id) => ({ id, label: DAILY_LABELS[id], target: targets[id] })),
  };
}

/** Coerção segura de um valor cru (save antigo, JSON editado) para número. */
export function finite(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function normalizeDaily(raw: unknown, now = Date.now()): DailyState {
  const date = dailyKey(now);
  const parsed = (raw ?? {}) as Partial<DailyState>;
  if (parsed.date !== date) {
    return { date, clicks: 0, bosses: 0, harvests: 0, startedAt: null, bestMs: null, claimed: false };
  }
  return {
    date,
    clicks: Math.max(0, Math.floor(finite(parsed.clicks))),
    bosses: Math.max(0, Math.floor(finite(parsed.bosses))),
    harvests: Math.max(0, Math.floor(finite(parsed.harvests))),
    startedAt: typeof parsed.startedAt === 'number' && Number.isFinite(parsed.startedAt) ? parsed.startedAt : null,
    bestMs: typeof parsed.bestMs === 'number' && Number.isFinite(parsed.bestMs) ? parsed.bestMs : null,
    claimed: parsed.claimed === true,
  };
}

function bumpDaily(daily: unknown, field: 'clicks' | 'bosses' | 'harvests'): DailyState {
  const fresh = normalizeDaily(daily);
  return {
    ...fresh,
    [field]: fresh[field] + 1,
    startedAt: fresh.startedAt ?? Date.now(),
  };
}

export function recordDailyClick(state: GameState): GameState {
  return { ...state, daily: bumpDaily(state.daily, 'clicks') };
}

export function dailyProgress(state: GameState, id: DailyObjectiveId): number {
  return normalizeDaily(state.daily)[id];
}

export function isDailyComplete(state: GameState, challenge = getDailyChallenge()): boolean {
  const progress = normalizeDaily(state.daily);
  return challenge.objectives.every((objective) => progress[objective.id] >= objective.target);
}

/** Paga a Mesa do Dia uma vez por dia: 1 Dado de Artífice e produção x3 por 3 min. */
export function claimDaily(state: GameState, now = Date.now()): GameState | null {
  const challenge = getDailyChallenge(now);
  const daily = normalizeDaily(state.daily, now);
  if (daily.claimed) return null;
  if (!challenge.objectives.every((objective) => daily[objective.id] >= objective.target)) return null;

  const elapsed = daily.startedAt ? Math.max(0, now - daily.startedAt) : 0;
  const next: GameState = {
    ...state,
    daily: { ...daily, claimed: true, bestMs: elapsed },
    dailyBestMs: state.dailyBestMs === null ? elapsed : Math.min(state.dailyBestMs, elapsed),
    artificerDice: state.artificerDice + 1,
    activeBoosts: [
      ...state.activeBoosts.filter((boost) => boost.id !== 'dailyChallenge'),
      { id: 'dailyChallenge', name: 'Mesa do Dia', desc: 'Produção x3', prodMult: 3, clickMult: 1, timeLeft: 180 },
    ],
  };
  return logChronicle(next, `daily-${challenge.key}`, '/icons/trophy.svg', 'Mesa do Dia concluída.');
}

/* ------------------------------------------------------------------ */
/* persistence                                                         */
/* ------------------------------------------------------------------ */

/**
 * Avança a taverna pelo tempo real decorrido, e não por um tique fixo.
 * Navegadores desaceleram (ou congelam) timers em abas em segundo plano; sem
 * isso, minutos de produção e de bônus sumiam em silêncio.
 */
export function advanceGame(state: GameState, seconds: number): GameState {
  const delta = Math.min(Math.max(0, seconds), MAX_CATCHUP_SECONDS);
  if (delta <= 0) return state;

  const next: GameState = { ...state, playTime: state.playTime + delta };
  if (state.activeBoosts.length > 0) {
    next.activeBoosts = state.activeBoosts
      .map((boost) => ({ ...boost, timeLeft: boost.timeLeft - delta }))
      .filter((boost) => boost.timeLeft > 0);
  }

  const production = getProduction(next);
  for (const resource of RESOURCE_IDS) {
    addResource(next, resource, production[resource] * delta);
  }
  if (next.larvae.length > 0) next.larvae = feedLarvae(next, production.players, delta);
  next.familiar = { ...next.familiar, xp: next.familiar.xp + FAMILIAR_XP_PER_SECOND * delta };
  const month = currentMonthKey();
  next.festival = next.festival.month === month
    ? { ...next.festival, points: next.festival.points + FESTIVAL_POINTS_PER_SECOND * delta }
    : { month, points: FESTIVAL_POINTS_PER_SECOND * delta, claimed: [] };
  return applyAchievements(grantArtificerDice(next));
}

/* ------------------------------------------------------------------ */
/* building synergies                                                  */
/* ------------------------------------------------------------------ */

export function isSynergyActive(state: GameState, synergy: SynergyData): boolean {
  return synergy.buildings.every((id) => (state.buildings[id] ?? 0) >= 1);
}

export function getActiveSynergies(state: GameState): SynergyData[] {
  return synergyData.filter((synergy) => isSynergyActive(state, synergy));
}

/** Multiplier granted by every complete synergy set. */
export function getSynergyBonus(state: GameState): number {
  return 1 + getActiveSynergies(state).reduce((sum, synergy) => sum + synergy.bonus, 0);
}

/** Buildings still missing from a set, used by the shop tooltip. */
export function getMissingSynergyBuildings(state: GameState, synergy: SynergyData): string[] {
  return synergy.buildings.filter((id) => (state.buildings[id] ?? 0) < 1);
}

/* ------------------------------------------------------------------ */
/* Mesas ao Vivo (boss encounters)                                     */
/* ------------------------------------------------------------------ */

/**
 * Click power used by Mesas ao Vivo. Temporary boosts are left out on purpose:
 * a boss must not spawn with the 777x HP of a Fúria dos Dados that expires
 * before the fight ends. Permanent multipliers (dice, Estúdio, Panteão,
 * festival, fame, campaigns) still scale the table.
 */
export function getBossClickValue(state: GameState): number {
  const base = getClickMultiplier(state, false) * getEquippedDie(state).clickMult * getStudioClick(state);
  // Dedos de Ouro pay a share of players/s; strip production boosts too so
  // the bonus does not shrink when Frenesi or the Troféu da Mesa runs out.
  const stablePlayers = getProduction(state).players / getBoostProd(state);
  return base + getFingerBonus(state) * stablePlayers;
}

export function getBossDamage(state: GameState): number {
  return Math.max(1, Math.round(getBossClickValue(state) * 10));
}

export function nextBossDelay(random: () => number = Math.random): number {
  return (BOSS_INTERVAL_MIN + random() * (BOSS_INTERVAL_MAX - BOSS_INTERVAL_MIN)) * 1000;
}

export function bossPhaseFor(boss: BossEncounter): number {
  const percent = boss.hp / boss.maxHp;
  if (percent <= 0.33) return 3;
  if (percent <= 0.66) return 2;
  return 1;
}

/** Couraçados abrem cada fase com um escudo de 25% do HP máximo. */
export function bossShieldFor(boss: BossEncounter): number {
  return boss.affix === 'armored' ? Math.round(boss.maxHp * BOSS_PHASE_SHIELD) : 0;
}

function appendBossLog(log: string[], line: string): string[] {
  return [...log, line].slice(-3);
}

function advanceBossPhase(boss: BossEncounter): BossEncounter {
  const phase = bossPhaseFor(boss);
  if (phase <= boss.phase) return boss;
  let next: BossEncounter = {
    ...boss,
    phase,
    ritualReady: true,
    log: appendBossLog(boss.log, `Fase ${phase}: a mesa muda de ritmo.`),
  };
  if (boss.affix === 'armored') {
    next = {
      ...next,
      shield: bossShieldFor(boss),
      log: appendBossLog(next.log, 'Escudo novo na mesa. Provocar abre a guarda.'),
    };
  }
  return next;
}

export function createBoss(state: GameState, random: () => number = Math.random): BossEncounter {
  const template = bossData[Math.floor(random() * bossData.length)];
  const maxHp = getBossDamage(state) * BOSS_HITS;
  const boss: BossEncounter = {
    ...template,
    key: `${template.id}-${Date.now()}`,
    hp: maxHp,
    maxHp,
    timeLeft: BOSS_DURATION + (hasEditorialUpgrade(state, 'serialized') ? 15 : 0),
    combo: 0,
    phase: 1,
    shield: 0,
    focus: 0,
    ritualReady: true,
    log: [`${template.name} senta à mesa. ${bossAffixLabels[template.affix].name}: ${bossAffixLabels[template.affix].desc}`],
  };
  return { ...boss, shield: bossShieldFor(boss) };
}

/** Basic attack: combo and Provocar focus both scale the damage. */
export function bossHitDamage(state: GameState, boss: BossEncounter): number {
  const combo = 1 + boss.combo * BOSS_COMBO_STEP;
  const focus = 1 + boss.focus * BOSS_FOCUS_STEP;
  return Math.round(getBossDamage(state) * combo * focus);
}

/** One free attack. The shield eats the whole hit until it breaks. */
export function bossAttack(state: GameState, boss: BossEncounter): BossEncounter {
  const damage = bossHitDamage(state, boss);
  let next: BossEncounter = { ...boss, combo: boss.combo + 1 };
  if (next.shield > 0) {
    const absorbed = Math.min(next.shield, damage);
    next = {
      ...next,
      shield: next.shield - absorbed,
      log: appendBossLog(next.log, `Escudo absorve ${formatNumber(absorbed)}.`),
    };
  } else {
    next = {
      ...next,
      hp: Math.max(0, next.hp - damage),
      log: appendBossLog(next.log, `${formatNumber(damage)} de dano na mesa.`),
    };
  }
  return advanceBossPhase(next);
}

/** Provocar: paga dados, quebra o escudo, soma foco e zera o combo. */
export function bossTaunt(state: GameState, boss: BossEncounter): { state: GameState; boss: BossEncounter } | null {
  if (state.dice < BOSS_TAUNT_COST) return null;
  const nextState: GameState = { ...state, dice: state.dice - BOSS_TAUNT_COST };
  const nextBoss: BossEncounter = {
    ...boss,
    shield: 0,
    focus: boss.focus + 1,
    combo: 0,
    log: appendBossLog(
      boss.log,
      boss.shield > 0 ? 'Escudo quebrado! Foco +1.' : 'A mesa perde a paciência. Foco +1.',
    ),
  };
  return { state: nextState, boss: nextBoss };
}

/** Ritual do Mestre: 35 dados, dano massivo que ignora escudo, uma vez por fase. */
export function bossRitual(state: GameState, boss: BossEncounter): { state: GameState; boss: BossEncounter } | null {
  if (!boss.ritualReady || state.dice < BOSS_RITUAL_COST) return null;
  const damage = Math.round(
    getBossDamage(state) * BOSS_RITUAL_MULT * (1 + boss.focus * BOSS_FOCUS_STEP),
  );
  const nextState: GameState = { ...state, dice: state.dice - BOSS_RITUAL_COST };
  const nextBoss: BossEncounter = {
    ...boss,
    hp: Math.max(0, boss.hp - damage),
    ritualReady: false,
    log: appendBossLog(boss.log, `Ritual do Mestre: ${formatNumber(damage)} de dano, escudo ignorado.`),
  };
  return { state: nextState, boss: advanceBossPhase(nextBoss) };
}

/**
 * Advances the fight clock. Affixes and phase 3 make the clock run faster and
 * Regenerador heals over time, so the table keeps pressure until the end.
 */
export function bossTick(
  state: GameState,
  boss: BossEncounter,
  dt: number,
): { boss: BossEncounter; expired: boolean } {
  void state;
  const speed = (boss.affix === 'swift' ? 1.3 : 1) * (boss.phase >= 3 ? 1.25 : 1);
  let next: BossEncounter = { ...boss, timeLeft: boss.timeLeft - dt * speed };
  if (next.affix === 'regenerating' && next.hp > 0) {
    next = { ...next, hp: Math.min(next.maxHp, next.hp + next.maxHp * 0.01 * dt) };
  }
  next = advanceBossPhase(next);
  return { boss: next, expired: next.timeLeft <= 0 };
}

/** Production reward, 2–3 Destino and a trophy boost; faster wins pay more. */
export function applyBossVictory(state: GameState, boss?: BossEncounter): { state: GameState; gains: Production } {
  const production = getProduction(state);
  const speedBonus = boss ? 1 + Math.max(0, boss.timeLeft / BOSS_DURATION) * 0.5 : 1;
  const gains: Production = {
    players: Math.max(production.players * 180 * speedBonus, 0),
    gold: Math.max(production.gold * 180 * speedBonus, 0),
    dice: Math.max(60, production.dice * 180 * speedBonus),
    inspiration: Math.max(25, production.inspiration * 180 * speedBonus),
    fate: getEditoraBossFate(state) + (boss && boss.timeLeft > BOSS_DURATION * 0.5 ? 1 : 0),
  };

  const next: GameState = {
    ...state,
    bossesDefeated: state.bossesDefeated + 1,
    daily: bumpDaily(state.daily, 'bosses'),
  };
  for (const resource of RESOURCE_IDS) addResource(next, resource, gains[resource]);

  const boosted = applyBoost(next, {
    id: 'bossTrophy',
    name: 'Troféu da Mesa',
    desc: 'Produção x3',
    prodMult: 3,
    clickMult: 1,
    timeLeft: 30,
  });
  const logged = state.bossesDefeated === 0
    ? logChronicle(boosted, 'firstBoss', '/icons/trophy.svg', `Primeira Mesa ao Vivo vencida${boss ? `: ${boss.name}` : ''}.`)
    : boosted;
  return { state: applyAchievements(logged), gains };
}

/* ------------------------------------------------------------------ */
/* Árvore da Editora                                                   */
/* ------------------------------------------------------------------ */

export function hasEditorialUpgrade(state: GameState, id: string): boolean {
  return state.editorialUpgrades.includes(id);
}

export function getEditoraProdBonus(state: GameState): number {
  return hasEditorialUpgrade(state, 'inkDeal') ? 1.25 : 1;
}

export function getEditoraGoldBonus(state: GameState): number {
  return hasEditorialUpgrade(state, 'goldRights') ? 1.5 : 1;
}

export function getEditoraDiceBonus(state: GameState): number {
  return hasEditorialUpgrade(state, 'diceRights') ? 1.5 : 1;
}

export function getEditoraPlayersBonus(state: GameState): number {
  return hasEditorialUpgrade(state, 'tithe') ? 1.5 : 1;
}

export function getEditoraFateBonus(state: GameState): number {
  return hasEditorialUpgrade(state, 'fateRights') ? 1.2 : 1;
}

export function getEditoraBossFate(state: GameState): number {
  return hasEditorialUpgrade(state, 'serialized') ? 3 : 2;
}

/** Start-of-campaign bonuses from the Início branch. */
export function applyCampaignStart(state: GameState): GameState {
  let next = state;
  // Mãos Atadas zera os cliques: sem um caixa inicial a campanha não compraria
  // nem a primeira construção e ficaria travada para sempre.
  if (next.activeRule === 'noClicks' && next.playersEarned === 0 && next.players <= 0) {
    next = { ...next, players: buildingsData[0].baseCost * 3 };
  }
  if (hasEditorialUpgrade(next, 'advance')) {
    next = {
      ...next,
      gold: next.gold + 5000,
      dice: next.dice + 500,
      inspiration: next.inspiration + 250,
    };
  }
  if (hasEditorialUpgrade(next, 'preSale')) {
    next = applyBoost(next, {
      id: 'editoraPreSale',
      name: 'Pré-venda',
      desc: 'Produção x3',
      prodMult: 3,
      clickMult: 1,
      timeLeft: 90,
    });
  }
  return next;
}

/** Buys one Editora node with publication points. */
export function tryBuyEditorial(state: GameState, id: string): GameState | null {
  const node = editorialData.find((entry) => entry.id === id);
  if (!node || hasEditorialUpgrade(state, id)) return null;
  if (state.publications < node.cost) return null;
  return applyAchievements({
    ...state,
    publications: state.publications - node.cost,
    editorialUpgrades: [...state.editorialUpgrades, id],
  });
}

/* ------------------------------------------------------------------ */
/* Dados de Artífice e maestria de construções                         */
/* ------------------------------------------------------------------ */

export function getMasteryLevel(state: GameState, buildingId: string): number {
  return state.masteryLevels[buildingId] ?? 0;
}

/** Each mastery level doubles that building's output, forever. */
export function getMasteryMultiplier(state: GameState, buildingId: string): number {
  return Math.pow(MASTERY_MULTIPLIER, getMasteryLevel(state, buildingId));
}

/** Mastery costs one die for level 1, two for level 2, and so on. */
export function getMasteryCost(level: number): number {
  return level + 1;
}

export function getTotalMasteryLevels(state: GameState): number {
  return Object.values(state.masteryLevels).reduce((sum, level) => sum + level, 0);
}

/** Marcos de 12h que o tempo de jogo já pagou. */
export function getArtificerDiceDue(state: GameState): number {
  return Math.floor(state.playTime / ARTIFICER_INTERVAL_SECONDS);
}

/** Segundos até o próximo Dado de Artífice. */
export function getArtificerNextIn(state: GameState): number {
  const nextAt = (state.artificerEarned + 1) * ARTIFICER_INTERVAL_SECONDS;
  return Math.max(0, nextAt - state.playTime);
}

/** Pays every clock milestone the player has passed since the last check. */
export function grantArtificerDice(state: GameState): GameState {
  const due = getArtificerDiceDue(state);
  if (due <= state.artificerEarned) return state;
  const gained = due - state.artificerEarned;
  return {
    ...state,
    artificerDice: state.artificerDice + gained,
    artificerEarned: due,
  };
}

/** Spends Artífice dice on one permanent mastery level of an owned building. */
export function tryBuyMastery(state: GameState, buildingId: string): GameState | null {
  if (!buildingsData.some((building) => building.id === buildingId)) return null;
  if ((state.buildings[buildingId] ?? 0) < 1) return null;
  const level = getMasteryLevel(state, buildingId);
  if (level >= ARTIFICER_MAX_MASTERY) return null;
  const cost = getMasteryCost(level);
  if (state.artificerDice < cost) return null;

  return applyAchievements({
    ...state,
    artificerDice: state.artificerDice - cost,
    masteryLevels: { ...state.masteryLevels, [buildingId]: level + 1 },
  });
}

/* ------------------------------------------------------------------ */
/* Goblins na Taverna (pestes)                                         */
/* ------------------------------------------------------------------ */

/** Multiplier the goblin applies to players production while it sits there. */
export function getPestPenalty(state: GameState): number {
  return state.pest ? 1 - PEST_PLAYERS_PENALTY : 1;
}

export function nextPestDelay(random: () => number = Math.random): number {
  return PEST_INTERVAL_MIN + random() * (PEST_INTERVAL_MAX - PEST_INTERVAL_MIN);
}

export interface PestReward {
  gold: number;
  dice: number;
  artificerDice: number;
}

/** Baú que o goblin deixa: paga pelo tempo em que ficou sugando a taverna. */
export function pestReward(
  state: GameState,
  pest: Pest,
  now = Date.now(),
  random: () => number = Math.random,
): PestReward {
  const seconds = Math.max(0, (now - pest.spawnedAt) / 1000);
  const minutes = Math.min(PEST_MAX_REWARD_MINUTES, Math.max(1, seconds / 60));
  const production = getProduction(state);
  return {
    gold: Math.max(150 * minutes, production.gold * 120 * (minutes / 3)),
    dice: Math.max(12 * minutes, production.dice * 120 * (minutes / 3)),
    artificerDice: random() < PEST_ARTIFICER_CHANCE ? 1 : 0,
  };
}

/** Removes the goblin and pays the chest it was carrying. */
export function expelPest(
  state: GameState,
  now = Date.now(),
  random: () => number = Math.random,
): { state: GameState; reward: PestReward } | null {
  const pest = state.pest;
  if (!pest) return null;

  const reward = pestReward(state, pest, now, random);
  const next: GameState = {
    ...state,
    pest: null,
    pestsExpelled: state.pestsExpelled + 1,
    artificerDice: state.artificerDice + reward.artificerDice,
  };
  addResource(next, 'gold', reward.gold);
  addResource(next, 'dice', reward.dice);
  return { state: applyAchievements(next), reward };
}

/* ------------------------------------------------------------------ */
/* Centro de Pesquisa e a Taverna Insaciável                           */
/* ------------------------------------------------------------------ */

/** A bênção do Centro de Pesquisa foi comprada nesta saga? */
export function hasResearchCenter(state: GameState): boolean {
  return state.prestigeUpgradesBought.includes(RESEARCH_CENTER_ID);
}

/** O painel fica visível para sempre depois da compra (ou de qualquer progresso). */
export function isResearchUnlocked(state: GameState): boolean {
  return hasResearchCenter(state)
    || state.research.done.length > 0
    || state.research.active !== null;
}

/** Próximo projeto da fila, ou null quando os cinco estão prontos. */
export function getNextResearch(state: GameState): ResearchData | null {
  return researchData.find((project) => !state.research.done.includes(project.id)) ?? null;
}

/** Projeto ativo que já passou do tempo e só espera o tick do app. */
export function getReadyResearch(state: GameState, now = Date.now()): ResearchData | null {
  if (!state.research.active || state.research.startedAt === null) return null;
  const project = researchData.find((entry) => entry.id === state.research.active);
  if (!project) return null;
  return now - state.research.startedAt >= project.minutes * 60000 ? project : null;
}

/** Estado do projeto ativo e do próximo, para o painel e o chip. */
export function getResearchStatus(state: GameState, now = Date.now()): {
  active: ResearchData | null;
  next: ResearchData | null;
  remaining: number;
  progress: number;
} {
  const active = researchData.find((entry) => entry.id === state.research.active) ?? null;
  const total = (active?.minutes ?? 0) * 60000;
  const elapsed = active && state.research.startedAt !== null
    ? Math.max(0, now - state.research.startedAt)
    : 0;
  return {
    active,
    next: getNextResearch(state),
    remaining: active ? Math.max(0, total - elapsed) : 0,
    progress: active && total > 0 ? Math.min(100, (elapsed / total) * 100) : 0,
  };
}

/** Starts the next project of the chain, paying its resource cost. */
export function startResearch(state: GameState, id: string, now = Date.now()): GameState | null {
  if (!hasResearchCenter(state) || state.research.active) return null;
  const project = researchData.find((entry) => entry.id === id);
  if (!project || state.research.done.includes(id) || getNextResearch(state)?.id !== id) return null;
  if (state[project.cost.resource] < project.cost.amount) return null;

  const next: GameState = {
    ...state,
    research: { ...state.research, active: id, startedAt: now },
  };
  next[project.cost.resource] = state[project.cost.resource] - project.cost.amount;
  return applyAchievements(next);
}

/** Marks the active project as finished; called by the app timer. */
export function finishResearch(state: GameState, id: string): GameState {
  if (state.research.active !== id) return state;
  const next: GameState = {
    ...state,
    research: {
      active: null,
      startedAt: null,
      done: state.research.done.includes(id) ? state.research.done : [...state.research.done, id],
    },
  };
  const project = researchData.find((entry) => entry.id === id);
  return project
    ? logChronicle(next, `research-${id}`, project.icon, `Pesquisa concluída: ${project.name}.`)
    : next;
}

/** Fome Coletiva concluída: a taverna está insaciável e as larvas podem aparecer. */
export function isTavernHungry(state: GameState): boolean {
  return state.research.done.includes(RESEARCH_HUNGER_ID);
}

/** Fração dos jogadores sugada pelas larvas, multiplicativa entre as larvas. */
export function getLarvaDrain(state: GameState): number {
  const count = state.larvae?.length ?? 0;
  return count === 0 ? 0 : 1 - (1 - LARVA_DRAIN) ** count;
}

/** Total de jogadores guardado pelas larvas agora. */
export function getLarvaStored(state: GameState): number {
  return state.larvae.reduce((total, larva) => total + larva.eaten, 0);
}

export function nextLarvaDelay(random: () => number = Math.random): number {
  return LARVA_SPAWN_MIN + random() * (LARVA_SPAWN_MAX - LARVA_SPAWN_MIN);
}

/** Adds one larva while the tavern is hungry and there is room. */
export function spawnLarva(state: GameState, now = Date.now()): GameState | null {
  if (!isTavernHungry(state) || state.larvae.length >= LARVA_MAX) return null;
  return { ...state, larvae: [...state.larvae, { spawnedAt: now, eaten: 0 }] };
}

/** Every tick, splits the drained players among the attached larvae. */
export function feedLarvae(state: GameState, netPlayers: number, dt: number): Larva[] {
  const count = state.larvae.length;
  if (count === 0) return state.larvae;
  const drain = getLarvaDrain(state);
  if (drain <= 0) return state.larvae;
  const gross = netPlayers / (1 - drain);
  const share = (gross * drain * dt) / count;
  return state.larvae.map((larva) => ({ ...larva, eaten: larva.eaten + share }));
}

/** Pops one larva and pays everything it stored, with 10% interest. */
export function popLarva(state: GameState, index: number): { state: GameState; reward: number } | null {
  const larva = state.larvae[index];
  if (!larva) return null;

  const reward = larva.eaten * LARVA_PAYOUT;
  const next: GameState = {
    ...state,
    larvae: state.larvae.filter((_, position) => position !== index),
    larvaePopped: state.larvaePopped + 1,
  };
  addResource(next, 'players', reward);
  return { state: applyAchievements(next), reward };
}
