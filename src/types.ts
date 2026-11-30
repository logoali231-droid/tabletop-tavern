export type ResourceType = 'players' | 'gold' | 'dice' | 'inspiration' | 'fate';

export type BuyAmount = 1 | 10 | 100 | 'max';

/** Como os números grandes aparecem na interface. */
export type NumberNotation = 'short' | 'scientific' | 'full';

export type ModalId = 'prestige' | 'publish' | 'editora' | 'artifice' | 'minigame' | 'achievements' | 'stats' | 'settings' | 'garden' | 'studio' | 'help' | 'familiar' | 'festival' | 'pantheon' | 'research' | 'advisor' | 'chronicle' | 'daily';

export type Production = Record<ResourceType, number>;

export interface Boost {
  id: string;
  name: string;
  desc: string;
  prodMult: number;
  clickMult: number;
  timeLeft: number;
}

/** One page of the Grimório holding a story thread. */
export interface GardenPlot {
  seedId: string;
  plantedAt: number;
}

export type SeedRarity = 'comum' | 'incomum' | 'raro' | 'lendário' | 'híbrido';

export type SeedReward =
  | { kind: 'resource'; resource: ResourceType; seconds: number; min: number }
  | { kind: 'boost'; name: string; prodMult: number; clickMult: number; duration: number }
  | { kind: 'fate'; amount: number };

export interface SeedData {
  id: string;
  name: string;
  rarity: SeedRarity;
  desc: string;
  icon: string;
  cost: number;
  growSeconds: number;
  /** Cursed tramas cut Idea production while they grow (fraction, 0–1). */
  drawback?: { inspiration: number };
  reward: SeedReward;
  req: (state: GameState) => boolean;
  reqHint: string;
}

/** A familiar that grows with XP and lends one aura at a time. */
export interface FamiliarState {
  xp: number;
  /** Active aura id, or null until the player picks one. */
  aura: string | null;
  /** Versão da curva de XP do save; usada para reescalar saves antigos uma única vez. */
  curve: number;
}

export interface FamiliarAuraData {
  id: string;
  name: string;
  icon: string;
  desc: string;
  /** Familiar level that unlocks this aura. */
  unlockLevel: number;
  /** Resource boosted while the aura is active. */
  resource: ResourceType;
  /** Fractional bonus at the unlock level. */
  base: number;
  /** Extra fraction per familiar level above the unlock level. */
  perLevel: number;
}

/** A god seated in the Pantheon: one strong buff and one real drawback. */
export interface GodData {
  id: string;
  name: string;
  title: string;
  icon: string;
  desc: string;
  buff: string;
  debuff: string;
  /** Multipliers over production; values below 1 are drawbacks. */
  production: Partial<Record<ResourceType, number>>;
  /** Multiplier over click power when the god is seated. */
  clickMult?: number;
  req: (state: GameState) => boolean;
  reqHint: string;
}

/** The festival of one real-world month. */
export interface FestivalData {
  /** 0 = January. */
  month: number;
  name: string;
  icon: string;
  flavor: string;
  desc: string;
  production: Partial<Record<ResourceType, number>>;
  clickMult?: number;
  /** Multiplier over golden-dice frequency. */
  goldenMult?: number;
}

export interface FestivalTierData {
  id: string;
  name: string;
  icon: string;
  points: number;
  desc: string;
}

export interface FestivalState {
  /** YYYY-MM of the month these points belong to. */
  month: string;
  points: number;
  /** Ids of the tiers already claimed this month. */
  claimed: string[];
}

export interface DieData {
  id: string;
  label: string;
  name: string;
  faces: number;
  /** Multiplier applied to the click value. */
  clickMult: number;
  /** Lowest natural d20 result that counts as a critical. */
  critMin: number;
  /** Multiplier for how often golden dice show up. */
  goldenMult: number;
  desc: string;
  flavor: string;
  icon: string;
  req: (state: GameState) => boolean;
  reqHint: string;
}

/** Regra opcional de campanha: restringe o jogo em troca de bônus permanente. */
export interface CampaignRuleData {
  id: string;
  name: string;
  icon: string;
  desc: string;
  restriction: string;
  /** Bônus permanente somado por campanha concluída com a regra. */
  prodBonus: number;
  fateBonus: number;
}

/** Uma linha do diário da saga, gravada quando um marco acontece. */
export interface ChronicleEntry {
  /** Chave única: o mesmo marco nunca é gravado duas vezes. */
  id: string;
  at: number;
  icon: string;
  text: string;
}

export type DailyObjectiveId = 'clicks' | 'bosses' | 'harvests';

/** Progresso do desafio do dia (zera quando a data local muda). */
export interface DailyState {
  /** YYYY-MM-DD do dia a que este progresso pertence. */
  date: string;
  clicks: number;
  bosses: number;
  harvests: number;
  /** Date.now() do primeiro progresso do dia; base para a marca de tempo. */
  startedAt: number | null;
  /** Tempo até concluir o desafio, em ms. */
  bestMs: number | null;
  claimed: boolean;
}

export interface GameState {
  players: number; playersEarned: number;
  gold: number; goldEarned: number;
  dice: number; diceEarned: number;
  inspiration: number; inspirationEarned: number;
  fate: number; fateEarned: number;
  clicks: number; clickMultiplier: number; globalMultiplier: number;
  buildings: Record<string, number>;
  buildingMultipliers: Record<string, number>;
  upgradesBought: string[];
  campaigns: number; campaignMultiplier: number; prestigeUpgradesBought: string[];
  /** Mesas ao Vivo (chefes) vencidas; permanente como as conquistas. */
  bossesDefeated: number;
  /** Second prestige layer: permanent Lendas, each one a permanent bonus. */
  legends: number;
  /** Spendable Editora points: each published saga grants a few. */
  publications: number;
  /** Sagas published, lifetime; achievements count this, so spending never regresses them. */
  publicationsEarned: number;
  /** Bought Editora tree nodes, permanent. */
  editorialUpgrades: string[];
  /** Saldo de Dados de Artífice, a moeda rara que paga maestria de construção. */
  artificerDice: number;
  /** Marcos de 12h já pagos pelo relógio de jogo, para não pagar duas vezes. */
  artificerEarned: number;
  /** Níveis de maestria por construção: cada nível dobra a produção dela, para sempre. */
  masteryLevels: Record<string, number>;
  /** Conselheiro liberado para sempre; gravado no save para sobreviver a resets. */
  advisorUnlocked: boolean;
  /** Goblin sugando a produção agora; null quando a taverna está limpa. */
  pest: Pest | null;
  /** Goblins expulsos na vida, permanente como as conquistas. */
  pestsExpelled: number;
  achievements: string[];
  /** Conquistas-sombra: escondidas até serem desbloqueadas; não dão fama. */
  shadowAchievements: string[];
  /** Preferências de exibição, gravadas junto com o save. */
  notation: NumberNotation;
  highContrast: boolean;
  reducedMotion: boolean;
  goldenDiceCollected: number;
  diceRolls: number;
  playTime: number;
  lastSeen: number;
  activeBoosts: Boost[];
  garden: (GardenPlot | null)[];
  plotsHarvested: number;
  /** Hybrid tramas discovered by crossbreeding; permanent like achievements. */
  hybridSeeds: string[];
  diceSet: string[];
  equippedDie: string | null;
  /** Permanent Estúdio de Ideias levels, bought with inspiration. */
  studioLevels: Record<string, number>;
  /** Companion that earns XP and lends an aura; permanent. */
  familiar: FamiliarState;
  /** This month's festival progress; resets when the real month changes. */
  festival: FestivalState;
  /** Two god slots; each god multiplies some resources and cuts others. */
  pantheon: (string | null)[];
  /** Linha de pesquisa do Centro de Pesquisa; permanente como as bênçãos. */
  research: ResearchState;
  /** Larvas da Taverna Insaciável agarradas agora; guardam o que sugam. */
  larvae: Larva[];
  /** Larvas estouradas na vida, permanente como as conquistas. */
  larvaePopped: number;
  soundOn: boolean;
  /** Contramestre comprado com Lendas (0 = nenhum, até 4). */
  foreman: number;
  /** Regra da campanha atual; só muda no reset. */
  activeRule: string | null;
  /** Regra escolhida para a próxima campanha. */
  pendingRule: string | null;
  /** Campanhas concluídas com cada regra; cada uma vale um bônus permanente. */
  ruleCampaigns: Record<string, number>;
  /** Diário da saga, mais recente primeiro. */
  chronicle: ChronicleEntry[];
  /** Desafio determinístico do dia (sem servidor). */
  daily: DailyState;
  /** Melhor marca local entre todos os desafios diários, em ms. */
  dailyBestMs: number | null;
  /** Date.now() da última recompensa diária coletada. */
  lastDailyReward: number;
  /** Último dia coletado no ciclo de 7 recompensas (0–7). */
  dailyStreak: number;
  /** Missões concluídas; permanentes como as conquistas. */
  questsCompleted: string[];
  /** Partidas de dados jogadas na vida; conta para a missão de minigame. */
  minigamePlays: number;
}

export interface BuildingData {
  id: string;
  name: string;
  baseCost: number;
  costRes: ResourceType;
  desc: string;
  flavor: string;
  icon: string;
  yield: Partial<Record<ResourceType, number>>;
  /** +1 Destino por campanha enquanto o tipo estiver construído (conta uma vez por tipo). */
  givesFatePoint?: boolean;
  req: (state: GameState) => boolean;
  reqHint: string;
}

export interface UpgradeData {
  id: string;
  name: string;
  cost: number;
  costRes: ResourceType;
  desc: string;
  icon: string;
  req: (state: GameState) => boolean;
  apply: (state: GameState) => void;
}

export interface PrestigeUpgradeData {
  id: string;
  name: string;
  cost: number;
  desc: string;
  icon: string;
  /** Section of the tree this blessing belongs to. */
  group: string;
  /** Shown while locked, to explain the requirement. */
  reqHint?: string;
  req: (state: GameState) => boolean;
  apply: (state: GameState) => void;
}

export interface StudioUpgradeData {
  id: string;
  name: string;
  icon: string;
  desc: string;
  /** Bonus granted by each level, shown as text. */
  perLevel: string;
  baseCost: number;
  /** Cost multiplier per level already owned. */
  growth: number;
}

export type AchievementCategory =
  | 'Geral'
  | 'Construções'
  | 'Prestígio'
  | 'Grimório'
  | 'Dados'
  | 'Estúdio'
  | 'Editora'
  | 'Artífice'
  | 'Sinergias';

export interface QuestData {
  id: string;
  name: string;
  desc: string;
  req: (state: GameState) => boolean;
  rewardDesc: string;
  applyReward: (state: GameState) => void;
}

export interface AchievementData {
  id: string;
  name: string;
  desc: string;
  icon: string;
  /** Group used by the achievement browser; untagged entries fall under Geral. */
  category?: AchievementCategory;
  req: (state: GameState) => boolean;
}

export interface GoldenEffect {
  id: string;
  name: string;
  desc: string;
  weight: number;
  prodMult: number;
  clickMult: number;
  duration: number;
  /** When set, the effect rains this many extra dice on the screen. */
  spawns?: number;
}

export interface SynergyData {
  id: string;
  name: string;
  /** Achievement unlocked when the whole set is owned. */
  achievement: string;
  icon: string;
  desc: string;
  /** Building ids that must each have at least one unit. */
  buildings: string[];
  /** Fractional global production bonus while active. */
  bonus: number;
}

export type BossAffix = 'armored' | 'regenerating' | 'swift';

export interface BossTemplate {
  id: string;
  name: string;
  icon: string;
  flavor: string;
  /** Extra rule that makes this table harder. */
  affix: BossAffix;
}

/** A running Mesa ao Vivo encounter. */
export interface BossEncounter extends BossTemplate {
  key: string;
  hp: number;
  maxHp: number;
  timeLeft: number;
  combo: number;
  /** 1, 2 or 3; the table gets a new trick at each phase. */
  phase: number;
  /** Absorbs damage and forces a Provocar before the table opens up. */
  shield: number;
  /** Stacks from Provocar; each one makes the next hits hurt more. */
  focus: number;
  /** One Ritual do Mestre is allowed per phase. */
  ritualReady: boolean;
  /** Short lines shown under the table. */
  log: string[];
}

/** A goblin pest stuck to the tavern, draining players until it is clicked away. */
export interface Pest {
  spawnedAt: number;
  clicks: number;
}

/** One project of the Centro de Pesquisa, done in order. */
export interface ResearchData {
  id: string;
  name: string;
  icon: string;
  desc: string;
  cost: { resource: ResourceType; amount: number };
  /** Real minutes the research takes once started. */
  minutes: number;
}

/** Progresso da linha de pesquisa; sobrevive a resets. */
export interface ResearchState {
  /** Projeto em andamento, ou null quando nada está sendo pesquisado. */
  active: string | null;
  /** Date.now() do início do projeto ativo. */
  startedAt: number | null;
  /** Projetos concluídos, na ordem em que foram terminados. */
  done: string[];
}

/** A hungry larva glued to the tavern, holding the players it drained. */
export interface Larva {
  spawnedAt: number;
  /** Jogadores já sugados; estourar devolve isso com juros. */
  eaten: number;
}

export type EditorialBranch = 'Economia' | 'Destino' | 'Início';

export interface EditorialUpgradeData {
  id: string;
  name: string;
  icon: string;
  desc: string;
  /** Cost in Editora points (state.publications). */
  cost: number;
  branch: EditorialBranch;
}
