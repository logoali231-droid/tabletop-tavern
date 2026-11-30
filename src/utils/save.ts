/**
 * Persistência do Tabletop Tavern: formato do save, backup da sessão, migração
 * de saves antigos e o ganho offline pago ao carregar.
 *
 * Módulo separado de `game.ts` de propósito: as regras do jogo não dependem de
 * `localStorage`, e a camada de gravação pode ser testada e alterada sozinha.
 */
import {
  buildingsData,
  diceSetData,
  editorialData,
  familiarAurasData,
  festivalTiersData,
  gardenHybridsData,
  pantheonData,
  questsData,
  researchData,
} from '../data/gameData';
import { ChronicleEntry, GameState, GardenPlot, Larva, ResearchState } from '../types';
import {
  ARTIFICER_MAX_MASTERY,
  CAMPAIGN_RULES,
  CHRONICLE_MAX,
  FAMILIAR_CURVE_VERSION,
  FAMILIAR_XP_PER_LEVEL,
  FOREMAN_LEVELS,
  GARDEN_MAX_SLOTS,
  LARVA_MAX,
  PANTHEON_SLOTS,
  RESEARCH_HUNGER_ID,
  RESOURCE_IDS,
  RULE_BONUS_CAP,
  PUBLICATIONS_PER_PUBLISH,
  addResource,
  applyAchievements,
  applyForemanOfflineBosses,
  createEmptyProduction,
  createInitialState,
  currentMonthKey,
  finite,
  getCampaignRule,
  getProduction,
  hasBlessing,
  normalizeDaily,
  OfflineReport,
  grantArtificerDice,
  seedById,
} from './game';

export const SAVE_KEY = 'tabletop-tavern-save-v2';
export const LEGACY_SAVE_KEY = 'tabletopTavernSaveReact';
export const SAVE_BACKUP_KEY = 'tabletop-tavern-save-v2-backup';
export const SAVE_VERSION = 3;

function publicationsEarned(parsed: Record<string, unknown>): number {
  const legacy = Math.max(0, Math.floor(finite(parsed.publications)));
  const earned = parsed.publicationsEarned;
  return typeof earned === 'number' && Number.isFinite(earned)
    ? Math.max(0, Math.floor(earned))
    : legacy;
}

function editorialPoints(parsed: Record<string, unknown>): number {
  const stored = Math.max(0, Math.floor(finite(parsed.publications)));
  const earned = parsed.publicationsEarned;
  // Old saves stored the number of sagas in `publications`: redeem them as points.
  return typeof earned === 'number' && Number.isFinite(earned)
    ? stored
    : stored * PUBLICATIONS_PER_PUBLISH;
}

function positive(value: unknown, fallback: number): number {
  const amount = finite(value, fallback);
  return amount > 0 ? amount : fallback;
}

function countRecord(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {};
  const counts: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const amount = Math.floor(finite(raw));
    if (amount > 0) counts[key] = amount;
  }
  return counts;
}

/** Maestria aceita só construções existentes e nunca passa do nível máximo. */
function masteryRecord(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {};
  const levels: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!buildingsData.some((building) => building.id === key)) continue;
    const level = Math.min(ARTIFICER_MAX_MASTERY, Math.max(0, Math.floor(finite(raw))));
    if (level > 0) levels[key] = level;
  }
  return levels;
}

function multiplierRecord(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {};
  const multipliers: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const amount = positive(raw, 1);
    if (amount !== 1) multipliers[key] = amount;
  }
  return multipliers;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === 'string');
}

function gardenRecord(value: unknown): (GardenPlot | null)[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, GARDEN_MAX_SLOTS).map((entry) => {
    if (!entry || typeof entry !== 'object') return null;
    const record = entry as { seedId?: unknown; plantedAt?: unknown };
    if (typeof record.seedId !== 'string' || !seedById(record.seedId)) return null;
    return { seedId: record.seedId, plantedAt: finite(record.plantedAt, Date.now()) };
  });
}

/**
 * Turns any parsed save (current, legacy or hand-edited) into a complete,
 * crash-free state. Returns null when the payload is not a save at all.
 */
/** Curva antiga: 25·(N−1)². O XP é reescalado uma vez para o nível de quem já jogava não cair. */
const LEGACY_FAMILIAR_XP_PER_LEVEL = 25;

function normalizeFamiliar(raw: unknown): { xp: number; aura: string | null; curve: number } {
  const parsed = (raw ?? {}) as { xp?: unknown; aura?: unknown; curve?: unknown };
  const aura = typeof parsed.aura === 'string' && familiarAurasData.some((entry) => entry.id === parsed.aura)
    ? parsed.aura
    : null;
  const legacy = finite(parsed.curve, 0) < FAMILIAR_CURVE_VERSION;
  const factor = legacy ? FAMILIAR_XP_PER_LEVEL / LEGACY_FAMILIAR_XP_PER_LEVEL : 1;
  return {
    xp: Math.max(0, finite(parsed.xp)) * factor,
    aura,
    curve: FAMILIAR_CURVE_VERSION,
  };
}

function normalizeFestival(raw: unknown): { month: string; points: number; claimed: string[] } {
  const month = currentMonthKey();
  const parsed = (raw ?? {}) as { month?: unknown; points?: unknown; claimed?: unknown };
  if (parsed.month !== month) return { month, points: 0, claimed: [] };
  return {
    month,
    points: Math.max(0, finite(parsed.points)),
    claimed: stringArray(parsed.claimed).filter((id) => festivalTiersData.some((tier) => tier.id === id)),
  };
}

function normalizeResearch(raw: unknown): ResearchState {
  const parsed = (raw ?? {}) as { active?: unknown; startedAt?: unknown; done?: unknown };
  // Id antigo da pesquisa final: saves anteriores à renomeação continuam válidos.
  const legacy = (id: unknown): string | null => (
    id === 'umaMente' ? RESEARCH_HUNGER_ID : typeof id === 'string' ? id : null
  );
  const done = stringArray(parsed.done)
    .map(legacy)
    .filter((id): id is string => typeof id === 'string')
    .filter((id) => researchData.some((project) => project.id === id));
  const activeId = legacy(parsed.active);
  const active = typeof activeId === 'string'
    && researchData.some((project) => project.id === activeId)
    && !done.includes(activeId)
    ? activeId
    : null;
  return {
    active,
    startedAt: active ? finite(parsed.startedAt, Date.now()) : null,
    done,
  };
}

function normalizeLarvae(raw: unknown): Larva[] {
  if (!Array.isArray(raw)) return [];
  const larvae: Larva[] = [];
  for (const entry of raw.slice(0, LARVA_MAX)) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as { spawnedAt?: unknown; eaten?: unknown };
    larvae.push({
      spawnedAt: finite(record.spawnedAt, Date.now()),
      eaten: Math.max(0, finite(record.eaten)),
    });
  }
  return larvae;
}

function normalizePantheon(raw: unknown): (string | null)[] {
  const slots: (string | null)[] = [null, null];
  if (!Array.isArray(raw)) return slots;
  for (let index = 0; index < PANTHEON_SLOTS; index += 1) {
    const id = raw[index];
    if (typeof id === 'string' && pantheonData.some((god) => god.id === id) && !slots.includes(id)) {
      slots[index] = id;
    }
  }
  return slots;
}

export function normalizeSave(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<GameState> & Record<string, unknown>;
  if (typeof parsed.players !== 'number' || !Number.isFinite(parsed.players)) return null;

  const campaigns = Math.max(0, Math.floor(finite(parsed.campaigns)));
  const diceSet = stringArray(parsed.diceSet).filter((id) => diceSetData.some((die) => die.id === id));
  if (!diceSet.includes('d4')) diceSet.unshift('d4');
  const equippedDie = typeof parsed.equippedDie === 'string' && diceSet.includes(parsed.equippedDie)
    ? parsed.equippedDie
    : 'd4';
  const research = normalizeResearch(parsed.research);
  const state: GameState = {
    ...createInitialState(),
    players: finite(parsed.players), playersEarned: finite(parsed.playersEarned),
    gold: finite(parsed.gold), goldEarned: finite(parsed.goldEarned),
    dice: finite(parsed.dice), diceEarned: finite(parsed.diceEarned),
    inspiration: finite(parsed.inspiration), inspirationEarned: finite(parsed.inspirationEarned),
    fate: finite(parsed.fate), fateEarned: finite(parsed.fateEarned),
    clicks: finite(parsed.clicks),
    clickMultiplier: positive(parsed.clickMultiplier, 1),
    globalMultiplier: positive(parsed.globalMultiplier, 1),
    buildings: countRecord(parsed.buildings),
    buildingMultipliers: multiplierRecord(parsed.buildingMultipliers),
    upgradesBought: stringArray(parsed.upgradesBought),
    campaigns,
    advisorUnlocked: parsed.advisorUnlocked === true
      || campaigns >= 1
      // Saves antigos que já publicaram perderam a flag; publicar exige 10 campanhas.
      || finite(parsed.legends) > 0
      || finite(parsed.publicationsEarned) > 0,
    campaignMultiplier: positive(parsed.campaignMultiplier, 1 + campaigns * 0.1),
    prestigeUpgradesBought: stringArray(parsed.prestigeUpgradesBought),
    bossesDefeated: Math.max(0, Math.floor(finite(parsed.bossesDefeated))),
    legends: Math.max(0, Math.floor(finite(parsed.legends))),
    publications: editorialPoints(parsed),
    publicationsEarned: publicationsEarned(parsed),
    editorialUpgrades: stringArray(parsed.editorialUpgrades)
      .filter((id) => editorialData.some((node) => node.id === id)),
    artificerDice: Math.max(0, Math.floor(finite(parsed.artificerDice))),
    artificerEarned: Math.max(0, Math.floor(finite(parsed.artificerEarned))),
    masteryLevels: masteryRecord(parsed.masteryLevels),
    pest: null,
    pestsExpelled: Math.max(0, Math.floor(finite(parsed.pestsExpelled))),
    achievements: stringArray(parsed.achievements),
    shadowAchievements: stringArray(parsed.shadowAchievements),
    notation: parsed.notation === 'scientific' || parsed.notation === 'full' ? parsed.notation : 'short',
    highContrast: parsed.highContrast === true,
    reducedMotion: parsed.reducedMotion === true,
    goldenDiceCollected: finite(parsed.goldenDiceCollected),
    diceRolls: finite(parsed.diceRolls),
    playTime: finite(parsed.playTime),
    // Saves do main antigo usavam lastSaved; preserva o ganho offline na migração.
    lastSeen: finite(parsed.lastSeen, finite(parsed.lastSaved, Date.now())),
    activeBoosts: [],
    garden: gardenRecord(parsed.garden),
    plotsHarvested: finite(parsed.plotsHarvested),
    hybridSeeds: stringArray(parsed.hybridSeeds)
      .filter((id) => gardenHybridsData.some((seed) => seed.id === id)),
    diceSet,
    equippedDie,
    studioLevels: countRecord(parsed.studioLevels),
    familiar: normalizeFamiliar(parsed.familiar),
    festival: normalizeFestival(parsed.festival),
    pantheon: normalizePantheon(parsed.pantheon),
    research,
    larvae: research.done.includes(RESEARCH_HUNGER_ID) ? normalizeLarvae(parsed.larvae) : [],
    larvaePopped: Math.max(0, Math.floor(finite(parsed.larvaePopped))),
    soundOn: parsed.soundOn !== false,
    foreman: Math.min(FOREMAN_LEVELS.length, Math.max(0, Math.floor(finite(parsed.foreman)))),
    activeRule: getCampaignRule(typeof parsed.activeRule === 'string' ? parsed.activeRule : null)?.id ?? null,
    pendingRule: getCampaignRule(typeof parsed.pendingRule === 'string' ? parsed.pendingRule : null)?.id ?? null,
    ruleCampaigns: Object.fromEntries(
      CAMPAIGN_RULES.map((rule) => [rule.id, Math.min(RULE_BONUS_CAP, Math.max(0, Math.floor(finite((parsed.ruleCampaigns as Record<string, unknown> | undefined)?.[rule.id]))))]),
    ),
    chronicle: (Array.isArray(parsed.chronicle) ? parsed.chronicle : [])
      .filter((entry): entry is ChronicleEntry => Boolean(entry)
        && typeof entry === 'object'
        && typeof (entry as ChronicleEntry).id === 'string'
        && typeof (entry as ChronicleEntry).text === 'string')
      .slice(0, CHRONICLE_MAX),
    daily: normalizeDaily(parsed.daily),
    dailyBestMs: typeof parsed.dailyBestMs === 'number' && Number.isFinite(parsed.dailyBestMs)
      ? Math.max(0, parsed.dailyBestMs)
      : null,
    lastDailyReward: Math.max(0, finite(parsed.lastDailyReward)),
    dailyStreak: Math.min(7, Math.max(0, Math.floor(finite(parsed.dailyStreak)))),
    questsCompleted: stringArray(parsed.questsCompleted)
      .filter((id) => questsData.some((quest) => quest.id === id)),
    minigamePlays: Math.max(0, Math.floor(finite(parsed.minigamePlays))),
  };

  // Redeem the old 'portal' building id so legacy saves keep their progress.
  const legacyPortal = state.buildings.portal;
  if (legacyPortal && !state.buildings.planarPortal) state.buildings.planarPortal = legacyPortal;
  delete state.buildings.portal;

  return state;
}

function computeOffline(state: GameState, lastSeen: number): OfflineReport | null {
  const elapsed = Math.max(0, (Date.now() - lastSeen) / 1000);
  if (elapsed < 60) return null;

  const hasMaster = hasBlessing(state, 'offlineMaster');
  const cap = hasBlessing(state, 'deepDreams') ? 72 : hasMaster ? 24 : 8;
  const efficiency = hasBlessing(state, 'dreamTavern') ? 1.5 : hasMaster ? 1 : 0.5;
  const seconds = Math.min(elapsed, cap * 3600);
  // Larvas não crescem offline: o ganho offline ignora o dreno delas.
  const production = getProduction(state.larvae.length > 0 ? { ...state, larvae: [] } : state);
  const gains = createEmptyProduction();
  let anything = false;

  for (const resource of RESOURCE_IDS) {
    const amount = production[resource] * seconds * efficiency;
    if (amount > 0.5) {
      gains[resource] = amount;
      anything = true;
    }
  }

  return anything ? { seconds, gains } : null;
}

export interface LoadResult {
  state: GameState;
  offline: OfflineReport | null;
  /** true quando o save principal falhou e o backup da sessão anterior foi usado. */
  recovered: boolean;
}

export function loadGame(): LoadResult {
  const base = createInitialState();
  // Ordem de confiança: save atual, save antigo, backup da sessão anterior.
  const keys = [SAVE_KEY, LEGACY_SAVE_KEY, SAVE_BACKUP_KEY];

  for (const key of keys) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return { state: base, offline: null, recovered: false };
    }
    if (!raw) continue;

    try {
      const parsed = JSON.parse(raw) as { lastSeen?: unknown };
      const state = normalizeSave(parsed);
      if (!state) continue;

      const offline = computeOffline(state, finite(parsed.lastSeen, Date.now()));
      if (offline) {
        for (const resource of RESOURCE_IDS) addResource(state, resource, offline.gains[resource]);
      }
      const recovered = key === SAVE_BACKUP_KEY;
      if (recovered) {
        // O save principal estava quebrado: tira ele da frente e mantém o backup
        // como ponto de recuperação em vez de gravá-lo por cima na primeira save.
        backupCaptured = true;
        try {
          localStorage.removeItem(SAVE_KEY);
        } catch {
          /* storage blocked: nothing to clean */
        }
      }
      // Contramestre IV: as Mesas ao Vivo que ele resolveu durante a ausência
      // são pagas no load, junto com o progresso offline.
      const withForeman = applyForemanOfflineBosses(state, finite(parsed.lastSeen, Date.now()));
      return {
        state: applyAchievements(grantArtificerDice(withForeman)),
        offline,
        recovered,
      };
    } catch {
      /* save ilegível: tenta a próxima cópia */
    }
  }

  return { state: base, offline: null, recovered: false };
}

export function serializeSave(state: GameState): string {
  // Boosts e pestes são de sessão: um goblin não deve reaparecer no save.
  // saveVersion e lastSeen carimbam o formato e o momento da gravação; a nuvem
  // usa esse carimbo para saber qual lado é mais novo antes de sobrescrever.
  return JSON.stringify({
    ...state,
    saveVersion: SAVE_VERSION,
    activeBoosts: [],
    pest: null,
    lastSeen: Date.now(),
  });
}

/**
 * Guarda a primeira gravação da sessão como backup: se o save principal for
 * corrompido no meio do caminho, ainda dá para voltar ao estado com que a
 * pessoa começou a jogar hoje.
 */
let backupCaptured = false;

export function saveGame(state: GameState): void {
  try {
    if (!backupCaptured) {
      const previous = localStorage.getItem(SAVE_KEY);
      if (previous) localStorage.setItem(SAVE_BACKUP_KEY, previous);
      backupCaptured = true;
    }
    localStorage.setItem(SAVE_KEY, serializeSave(state));
  } catch {
    /* storage may be full or blocked; the game keeps running in memory */
  }
}
