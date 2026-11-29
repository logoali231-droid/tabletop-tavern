/**
 * Revelação progressiva dos sistemas.
 *
 * O jogo tem muitas camadas; mostrar todas as abas no primeiro minuto é o que
 * mais assusta quem chega. Cada sistema ganha um marco de entrada e só aparece
 * na interface quando ele é alcançado (o botão some, não fica só "bloqueado"):
 * a pessoa descobre o jogo aos poucos, e o save antigo continua vendo tudo o
 * que já usava.
 */
import { GameState, ModalId } from '../types';

export type SystemId =
  | 'studio'
  | 'garden'
  | 'dice'
  | 'artifice'
  | 'familiar'
  | 'festival'
  | 'pantheon'
  | 'prestige'
  | 'publish'
  | 'achievements'
  | 'chronicle'
  | 'editora';

export interface SystemUnlock {
  id: SystemId;
  /** Painel aberto pelo botão do sistema. */
  modal: ModalId;
  label: string;
  icon: string;
  /** Texto do aviso quando o sistema é revelado. */
  desc: string;
  unlocked: (state: GameState) => boolean;
}

/**
 * Marcos escolhidos para caber na curva de progressão medida pelo simulador
 * (`npm run sim`): inspiração aos primeiros escribas, prestígio em 100 mil
 * jogadores, camadas de fim de jogo só depois da primeira campanha.
 */
export const SYSTEM_UNLOCKS: SystemUnlock[] = [
  {
    id: 'studio',
    modal: 'studio',
    label: 'Estúdio de Ideias',
    icon: '/icons/inspiration.svg',
    desc: 'Gaste inspiração em melhorias permanentes de produção e clique.',
    unlocked: (state) => state.inspirationEarned > 0 || Object.keys(state.studioLevels).length > 0,
  },
  {
    id: 'garden',
    modal: 'garden',
    label: 'Grimório de Tramas',
    icon: '/icons/scroll.svg',
    desc: 'Plante tramas, colha recompensas e cruze vizinhas para descobrir híbridos.',
    unlocked: (state) => state.inspirationEarned > 0
      || state.garden.some((plot) => plot !== null)
      || state.plotsHarvested > 0,
  },
  {
    id: 'dice',
    modal: 'minigame',
    label: 'Mesa de Dados',
    icon: '/icons/dice.svg',
    desc: 'Role os dados que a taverna junta: críticos rendem produção e Destino.',
    unlocked: (state) => state.diceEarned > 0 || state.diceSet.length > 1 || state.diceRolls > 0,
  },
  {
    id: 'artifice',
    modal: 'artifice',
    label: 'Dados de Artífice',
    icon: '/icons/artificer.svg',
    desc: 'Cada dado raro compra maestria: o dobro de produção de uma construção, para sempre.',
    unlocked: (state) => state.artificerEarned > 0 || Object.keys(state.masteryLevels).length > 0,
  },
  {
    id: 'familiar',
    modal: 'familiar',
    label: 'Familiar',
    icon: '/icons/lute.svg',
    desc: 'Seu companheiro ganha XP jogando e empresta uma aura por vez.',
    unlocked: (state) => state.campaigns >= 1,
  },
  {
    id: 'festival',
    modal: 'festival',
    label: 'Festival do Mês',
    icon: '/icons/crown.svg',
    desc: 'Todo mês real traz um festival com pontos e brindes para resgatar.',
    unlocked: (state) => state.playersEarned >= 100_000 || state.campaigns >= 1,
  },
  {
    id: 'pantheon',
    modal: 'pantheon',
    label: 'Panteão',
    icon: '/icons/fate.svg',
    desc: 'Dois deuses por vez: cada um multiplica um recurso e corta outro.',
    unlocked: (state) => state.campaigns >= 3 || state.pantheon.some((god) => god !== null),
  },
  {
    id: 'prestige',
    modal: 'prestige',
    label: 'Prestígio',
    icon: '/icons/fate.svg',
    desc: 'Recomece a taverna com bênçãos permanentes e campanhas mais rápidas.',
    unlocked: (state) => state.playersEarned >= 100_000 || state.campaigns >= 1 || state.fate > 0,
  },
  {
    id: 'publish',
    modal: 'publish',
    label: 'Publicar saga',
    icon: '/icons/crown.svg',
    desc: 'Dez campanhas viram uma Lenda: a segunda camada de prestígio.',
    unlocked: (state) => state.campaigns >= 1 || state.legends > 0 || state.publicationsEarned > 0,
  },
  {
    id: 'editora',
    modal: 'editora',
    label: 'Editora',
    icon: '/icons/scroll.svg',
    desc: 'Gaste os pontos da publicação numa árvore permanente de bônus.',
    unlocked: (state) => state.publicationsEarned > 0 || state.legends > 0,
  },
  {
    id: 'achievements',
    modal: 'achievements',
    label: 'Conquistas',
    icon: '/icons/trophy.svg',
    desc: 'Cada conquista soma fama, e fama é produção.',
    unlocked: () => true,
  },
  {
    id: 'chronicle',
    modal: 'chronicle',
    label: 'Crônicas',
    icon: '/icons/scroll.svg',
    desc: 'O diário da saga e o desafio do dia.',
    unlocked: () => true,
  },
];

const BY_ID = new Map(SYSTEM_UNLOCKS.map((system) => [system.id, system]));

export function getSystemUnlock(id: SystemId): SystemUnlock {
  const system = BY_ID.get(id);
  if (!system) throw new Error(`Sistema desconhecido: ${id}`);
  return system;
}

/** O botão deste sistema já pode aparecer? */
export function isSystemVisible(state: GameState, id: SystemId): boolean {
  return getSystemUnlock(id).unlocked(state);
}

/** Sistemas visíveis agora, na ordem de apresentação. */
export function getVisibleSystems(state: GameState): SystemId[] {
  return SYSTEM_UNLOCKS.filter((system) => system.unlocked(state)).map((system) => system.id);
}
