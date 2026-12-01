import { GameState } from '../types';
import { buildingsData, editorialData, festivalTiersData, researchData, studioData, synergyData } from './gameData';

/**
 * Conquistas-sombra: ficam escondidas no painel até serem desbloqueadas.
 * Não dão fama nem produção; existem para recompensar o jeito estranho de jogar.
 */
export interface ShadowAchievementData {
  id: string;
  name: string;
  desc: string;
  icon: string;
  req: (state: GameState) => boolean;
}

export const shadowAchievementsData: ShadowAchievementData[] = [
  {
    id: 'shadowMadrugada',
    name: 'Mestre da Madrugada',
    desc: 'Hospede uma sessão entre 3h e 4h da manhã. A taverna nunca fecha.',
    icon: '/icons/fate.svg',
    req: () => {
      const hour = new Date().getHours();
      return hour === 3;
    },
  },
  {
    id: 'shadowSemCliques',
    name: 'Mãos no Bolso',
    desc: 'Conclua uma campanha sem clicar na mesa nem uma vez.',
    icon: '/icons/shield.svg',
    req: (state) => state.campaigns >= 1 && state.clicks === 0,
  },
  {
    id: 'shadowSemDados',
    name: 'Dados na Gaveta',
    desc: 'Jogue por 5 horas sem rolar o D20 uma única vez.',
    icon: '/icons/dice.svg',
    req: (state) => state.playTime >= 5 * 3600 && state.diceRolls === 0,
  },
  {
    id: 'shadowSemTramas',
    name: 'Página em Branco',
    desc: 'Jogue por 10 horas sem colher nenhuma trama do Grimório.',
    icon: '/icons/scroll.svg',
    req: (state) => state.playTime >= 10 * 3600 && state.plotsHarvested === 0,
  },
  {
    id: 'shadowSemChefes',
    name: 'Mesa Tranquila',
    desc: 'Conclua 10 campanhas sem vencer nenhuma Mesa ao Vivo.',
    icon: '/icons/tavern.svg',
    req: (state) => state.campaigns >= 10 && state.bossesDefeated === 0,
  },
  {
    id: 'shadowSemOuro',
    name: 'Economia de Favores',
    desc: 'Jogue por 1 hora sem ganhar um único de ouro.',
    icon: '/icons/gold.svg',
    req: (state) => state.playTime >= 3600 && state.goldEarned === 0,
  },
  {
    id: 'shadowUmTipo',
    name: 'Monocultura',
    desc: 'Tenha 1.000 unidades de um único tipo de construção e nenhum outro.',
    icon: '/icons/table.svg',
    req: (state) => {
      const counts = Object.values(state.buildings).filter((count) => count > 0);
      return counts.length === 1 && counts[0] >= 1000;
    },
  },
  {
    id: 'shadowJardimCheio',
    name: 'Nove Páginas',
    desc: 'Ocupe as nove páginas do Grimório ao mesmo tempo.',
    icon: '/icons/scroll.svg',
    req: (state) => state.garden.length >= 9 && state.garden.every((plot) => plot !== null),
  },
  {
    id: 'shadowLarvasCheias',
    name: 'A Mesa Servida',
    desc: 'Deixe oito larvas grudadas na taverna ao mesmo tempo.',
    icon: '/icons/larva.svg',
    req: (state) => state.larvae.length >= 8,
  },
  {
    id: 'shadowColecaoCompleta',
    name: 'Colecionador Obsessivo',
    desc: 'Junte os seis dados da coleção.',
    icon: '/icons/dice.svg',
    req: (state) => state.diceSet.length >= 6,
  },
  {
    id: 'shadowPanteaoCheio',
    name: 'Dois Assentos, Dois Deuses',
    desc: 'Sente dois deuses no Panteão ao mesmo tempo.',
    icon: '/icons/fate.svg',
    req: (state) => state.pantheon.filter((god) => god !== null).length >= 2,
  },
  {
    id: 'shadowPesquisaCompleta',
    name: 'Cientista da Taverna',
    desc: 'Conclua todos os projetos do Centro de Pesquisa.',
    icon: '/icons/scroll.svg',
    req: (state) => state.research.done.length >= researchData.length,
  },
  {
    id: 'shadowTodasSinergias',
    name: 'Casa Cheia',
    desc: 'Ative todas as sinergias de construções ao mesmo tempo.',
    icon: '/icons/hall.svg',
    req: (state) => synergyData.every((synergy) => synergy.buildings.every((id) => (state.buildings[id] ?? 0) >= 1)),
  },
  {
    id: 'shadowEstudio20',
    name: 'Oficina Completa',
    desc: 'Leve todos os manuscritos do Estúdio ao nível 20.',
    icon: '/icons/inspiration.svg',
    req: (state) => studioData.every((upgrade) => (state.studioLevels[upgrade.id] ?? 0) >= 20),
  },
  {
    id: 'shadowGoldenZero',
    name: 'Cego para Dourados',
    desc: 'Jogue por 5 horas sem coletar um Dado Dourado.',
    icon: '/icons/golden-d20.svg',
    req: (state) => state.playTime >= 5 * 3600 && state.goldenDiceCollected === 0,
  },
  {
    id: 'shadowPublicador100',
    name: 'A Editora Inteira',
    desc: 'Publique 100 sagas.',
    icon: '/icons/crown.svg',
    req: (state) => state.publicationsEarned >= 100,
  },
  {
    id: 'shadowLenda1000',
    name: 'Mil Lendas',
    desc: 'Acumule 1.000 Lendas.',
    icon: '/icons/trophy.svg',
    req: (state) => state.legends >= 1000,
  },
  {
    id: 'shadowFestivalCompleto',
    name: 'Festa Sem Fim',
    desc: 'Resgate todos os brindes do festival no mesmo mês.',
    icon: '/icons/crown.svg',
    req: (state) => festivalTiersData.every((tier) => state.festival.claimed.includes(tier.id)),
  },
  {
    id: 'shadowEditoraCompleta',
    name: 'Contrato Vitalício',
    desc: 'Complete todos os nós da Árvore da Editora.',
    icon: '/icons/scroll.svg',
    req: (state) => editorialData.every((node) => state.editorialUpgrades.includes(node.id)),
  },
  {
    id: 'shadowMestreDeTudo',
    name: 'Mestre de Todas as Mesas',
    desc: 'Tenha maestria máxima em todas as construções.',
    icon: '/icons/forge.svg',
    req: (state) => buildingsData.every((building) => (state.masteryLevels[building.id] ?? 0) >= 5),
  },

  /*
   * Cauda longa, no espírito das shadow achievements do Cookie Clicker
   * (1.000 ascensões, 27.777 golden cookies, um save de um ano): contadores
   * vitalícios que só fecham depois de meses ou anos de taverna. Todos
   * sobrevivem a campanhas e publicações, então o relógio nunca zera — e,
   * como as demais sombras, não dão fama. A última pede três anos de jogo.
   */
  {
    id: 'shadowCicloSemFim',
    name: 'Ciclo Sem Fim',
    desc: 'Conclua 1.000 campanhas. A taverna já sabe seu nome de cor.',
    icon: '/icons/fate.svg',
    req: (state) => state.campaigns >= 1000,
  },
  {
    id: 'shadowSeteFerraduras',
    name: 'Sete Ferraduras',
    desc: 'Colete 27.777 Dados Dourados na vida.',
    icon: '/icons/golden-d20.svg',
    req: (state) => state.goldenDiceCollected >= 27777,
  },
  {
    id: 'shadowEditoraMilenar',
    name: 'Editora Milenar',
    desc: 'Publique 1.000 sagas.',
    icon: '/icons/crown.svg',
    req: (state) => state.publicationsEarned >= 1000,
  },
  {
    id: 'shadowMaoCalejada',
    name: 'Mão Calejada',
    desc: 'Role o D20 100.000 vezes.',
    icon: '/icons/dice.svg',
    req: (state) => state.diceRolls >= 100000,
  },
  {
    id: 'shadowColheitaEterna',
    name: 'Colheita Eterna',
    desc: 'Colha 100.000 tramas do Grimório.',
    icon: '/icons/scroll.svg',
    req: (state) => state.plotsHarvested >= 100000,
  },
  {
    id: 'shadowPragaDeGoblins',
    name: 'Praga de Goblins',
    desc: 'Expulse 10.000 goblins da taverna.',
    icon: '/icons/goblin.svg',
    req: (state) => state.pestsExpelled >= 10000,
  },
  {
    id: 'shadowUmAnoDeTaverna',
    name: 'Um Ano de Taverna',
    desc: 'Some 365 dias de tempo de jogo.',
    icon: '/icons/tavern.svg',
    req: (state) => state.playTime >= 365 * 86400,
  },
  {
    id: 'shadowTresAnosDeTaverna',
    name: 'Três Anos de Taverna',
    desc: 'Some 1.095 dias de tempo de jogo. A última conquista da casa.',
    icon: '/icons/hall.svg',
    req: (state) => state.playTime >= 1095 * 86400,
  },
];
