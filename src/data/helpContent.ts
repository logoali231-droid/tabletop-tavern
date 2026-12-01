/**
 * O manual do jogo.
 *
 * O jogo tem muitas camadas, então o manual é organizado em quatro grupos —
 * primeiros passos, sistemas do meio do jogo, camadas de prestígio e fim de
 * jogo — mais uma referência. Cada seção diz quando ela aparece e cada item
 * cabe em poucas linhas: é para consultar, não para ler de uma vez.
 */

export type HelpGroupId = 'inicio' | 'sistemas' | 'progressao' | 'fim' | 'referencia';

export interface HelpGroup {
  id: HelpGroupId;
  title: string;
  icon: string;
  summary: string;
}

export interface HelpItem {
  label: string;
  text: string;
  /** Optional concrete example, shown as a highlighted line under the text. */
  example?: string;
}

export interface HelpSection {
  id: string;
  title: string;
  icon: string;
  group: HelpGroupId;
  /** Marco que faz o sistema aparecer na interface. */
  unlock?: string;
  items: HelpItem[];
}

/** Uma etapa do mapa de progressão mostrado no topo do manual. */
export interface HelpStage {
  when: string;
  title: string;
  detail: string;
}

export const helpGroups: HelpGroup[] = [
  {
    id: 'inicio',
    title: 'Primeiros passos',
    icon: '/icons/table.svg',
    summary: 'Clique, recursos, compras e conquistas: o que importa nos primeiros minutos.',
  },
  {
    id: 'sistemas',
    title: 'Sistemas do meio',
    icon: '/icons/dice.svg',
    summary: 'Dados dourados, D20, Grimório, Estúdio e sinergias: o jogo abre essas abas aos poucos.',
  },
  {
    id: 'progressao',
    title: 'Prestígio em camadas',
    icon: '/icons/fate.svg',
    summary: 'Campanha, publicação, Editora, regras, Contramestre e Conselheiro.',
  },
  {
    id: 'fim',
    title: 'Fim de jogo e companheiros',
    icon: '/icons/crown.svg',
    summary: 'Chefes, goblins, Artífice, Familiar, Festival, Panteão, Pesquisa e larvas.',
  },
  {
    id: 'referencia',
    title: 'Referência',
    icon: '/icons/scroll.svg',
    summary: 'Crônicas, desafio do dia, save, glossário e a inspiração declarada.',
  },
];

/** O caminho do jogo, em ordem: cada marco abre alguma coisa. */
export const helpStages: HelpStage[] = [
  {
    when: 'Primeiros minutos',
    title: 'Clique e compre',
    detail: 'A mesa paga jogadores. A Mesa de Jogo custa 10 e rende +0,2/s; a primeira melhoria dobra o clique.',
  },
  {
    when: 'Mil jogadores',
    title: 'A taverna cresce',
    detail: 'Lanchonete traz ouro, construções trazem inspiração e dados. Os Dados Dourados já aparecem sozinhos.',
  },
  {
    when: 'Primeira inspiração',
    title: 'Estúdio e Grimório',
    detail: 'Os botões Ideias e Grimório aparecem na barra superior: gastam inspiração em bônus permanentes.',
  },
  {
    when: 'Primeiro dado',
    title: 'Mesa de Dados',
    detail: 'O botão Dados abre o D20 e a coleção de seis dados. O Dado de Artífice é mais raro e aparece depois.',
  },
  {
    when: '5 mil jogadores',
    title: 'Mesas ao Vivo e goblins',
    detail: 'Chefes de 45 segundos passam a sentar à mesa e goblins grudam na taverna até serem expulsos.',
  },
  {
    when: '100 mil jogadores',
    title: 'O primeiro Destino',
    detail: 'Surge o Prestígio no menu ⋯ Mais. Um reset troca a campanha por bênçãos permanentes.',
  },
  {
    when: '1ª campanha',
    title: 'Conselheiro, Familiar e Festival',
    detail: 'O Conselheiro abre (recompensa de prestígio), junto com o Familiar e o Festival do mês. Publicar vira meta.',
  },
  {
    when: '3 campanhas',
    title: 'Panteão',
    detail: 'Dois deuses se sentam à mesa: cada um multiplica um recurso e corta outro.',
  },
  {
    when: '10 campanhas',
    title: 'Publicar a saga',
    detail: 'Cada 5 campanhas viram 1 Lenda. Publicar zera bênçãos e Destino, mas dá Lendas e pontos de Editora.',
  },
  {
    when: 'Centro de Pesquisa',
    title: 'Pesquisa e Taverna Insaciável',
    detail: 'A bênção de 10 Destino abre cinco projetos; o último libera as larvas da Taverna Insaciável.',
  },
  {
    when: 'Fim de jogo',
    title: 'Automação e desafios',
    detail: 'O Contramestre compra sozinho, as regras de campanha pagam bônus e as Crônicas guardam o diário e o desafio do dia.',
  },
];

export const helpSections: HelpSection[] = [
  {
    id: 'comeco',
    title: 'Comece por aqui',
    icon: '/icons/table.svg',
    group: 'inicio',
    unlock: 'Visível desde o primeiro clique.',
    items: [
      {
        label: 'Seu primeiro clique',
        text: 'Clique na mesa para juntar jogadores. No começo cada clique vale 1; fama, campanhas, bônus ativos e o dado equipado aumentam esse valor.',
        example: 'Dez cliques dão 10 jogadores — o suficiente para a primeira Mesa de Jogo.',
      },
      {
        label: 'A primeira compra',
        text: 'A Mesa de Jogo custa 10 jogadores e rende +0,2 por segundo. Compre algumas antes de partir para o Escudo do Mestre, que custa 100 e rende +1/s.',
        example: 'Com 10 Mesas você faz +2/s e recupera os 100 do Escudo em 50 segundos.',
      },
      {
        label: 'O jogo se revela aos poucos',
        text: 'Os sistemas não aparecem todos de uma vez: cada botão nasce quando você alcança o marco dele, e um aviso conta o que abriu. Nada que você já usava some.',
        example: 'O Grimório só aparece depois da primeira inspiração; o Prestígio, depois de 100 mil jogadores.',
      },
      {
        label: 'Se ficar em dúvida',
        text: 'A construção marcada com "???" mostra o requisito da próxima. O ⓘ de cada linha detalha produção e preço. Depois da primeira campanha, o Conselheiro diz qual compra rende mais.',
      },
      {
        label: 'O que fazer quando travar',
        text: 'Se nada estiver ao alcance, espere a produção, compre a melhoria mais barata ou olhe o próximo marco do mapa acima. O jogo não tem morte nem derrota: só ritmo.',
      },
    ],
  },
  {
    id: 'diario',
    title: 'Diário, missões e volta',
    icon: '/icons/gold.svg',
    group: 'inicio',
    unlock: 'Visível desde o começo, no ícone da moeda e na aba Missões da loja.',
    items: [
      {
        label: 'Recompensa diária',
        text: 'O ícone da moeda no topo abre o ciclo de sete dias. Cada dia paga um recurso diferente, igual a alguns minutos da produção atual da taverna; o sétimo paga 1 Destino e meia hora de produção. O resgate fica disponível a cada 24h.',
        example: 'Voltar em dois dias seguidos não perde a sequência; ficar mais de 48h fora recomeça no dia 1.',
      },
      {
        label: 'Missões de entrada',
        text: 'A aba Missões da loja mostra objetivos simples, como hospedar 50 sessões ou comprar 10 Mesas, e depois metas de meio de jogo: prestígio, sagas publicadas e Mesas ao Vivo vencidas. Quando o objetivo fica pronto, o botão Coletar paga a recompensa uma única vez.',
        example: 'Sorte de Iniciante pede 3 rolagens no D20 e paga 2 inspiração.',
      },
      {
        label: 'Voltar depois',
        text: 'Ao abrir o jogo, a taverna paga a produção do tempo em que ficou fechada, com um limite e uma eficiência que as bênçãos de prestígio melhoram. O relatório mostra o que entrou.',
        example: 'Sem bênçãos, o ganho offline é limitado a 8h e paga metade da produção; Dream Tavern melhora isso.',
      },
    ],
  },
  {
    id: 'recursos',
    title: 'Os cinco recursos',
    icon: '/icons/players.svg',
    group: 'inicio',
    unlock: 'Jogadores e ouro desde o começo; os outros aparecem quando são ganhos.',
    items: [
      {
        label: 'Jogadores',
        text: 'A moeda do começo: paga construções, melhoria de clique e é a base do Destino no reset.',
        example: '100 mil jogadores ganhos na campanha valem 1 ponto de Destino.',
      },
      {
        label: 'Ouro',
        text: 'Paga as construções grandes e as melhorias de verdade. Vem de construções, cliques, D20 e eventos dourados.',
        example: 'A Lanchonete é a primeira fonte de ouro: 0,5 por segundo.',
      },
      {
        label: 'Dados',
        text: 'Pagam rolagens de D20, a aceleração de tramas no Grimório e o Provocar nas Mesas ao Vivo.',
        example: 'A primeira rolagem custa 10 dados; 5 dados adiantam 30 segundos de uma trama.',
      },
      {
        label: 'Inspiração',
        text: 'Paga sementes do Grimório, níveis do Estúdio de Ideias e projetos do Centro de Pesquisa.',
        example: 'O primeiro nível de Fluxo de Ideias custa 80 inspiração e dá +10% de ideias.',
      },
      {
        label: 'Destino',
        text: 'Só vem de resets, tramas e eventos. Compra bênçãos e nunca é perdido ao resetar; o total histórico também conta para o Panteão.',
        example: 'Cada década de jogadores ganhos rende 1 Destino: 100 mil valem 1, 1 milhão vale 2, 10 milhões valem 3.'
      },
    ],
  },
  {
    id: 'construcoes',
    title: 'Construções',
    icon: '/icons/tavern.svg',
    group: 'inicio',
    unlock: 'A aba Construções desde o começo; a lista cresce com os marcos.',
    items: [
      {
        label: 'Quarenta e cinco opções',
        text: 'As primeiras pagam em jogadores; as últimas custam ouro, dados ou inspiração e produzem recursos diferentes. Cada uma tem um papel.',
      },
      {
        label: 'O preço sobe 15% por unidade',
        text: 'Cada unidade nova custa 15% mais que a anterior. Comprar em lote cobra exatamente a soma dessas unidades.',
        example: 'Mesa de Jogo: 10 → 11 → 13 → 15 → 17 jogadores.',
      },
      {
        label: 'Não compre só a mais cara',
        text: 'Uma construção barata que completa uma sinergia pode render mais que a próxima unidade da cara. Olhe o bônus global antes de decidir.',
        example: 'Mesa Posta pede Taverna, Bardo Viajante e Lanchonete: uma de cada já dá +15% de produção.',
      },
      {
        label: 'A última é você',
        text: 'A construção "Você" fica no fim da lista, custa ouro e exige a Mesa Infinita e uma campanha publicada. Em troca, produz os cinco recursos, inclusive Destino.',
      },
      {
        label: 'Detalhes por linha',
        text: 'O botão ⓘ de cada construção abre produção por unidade, total atual e preço da próxima compra sem sair da loja.',
      },
    ],
  },
  {
    id: 'melhorias',
    title: 'Melhorias',
    icon: '/icons/scroll.svg',
    group: 'inicio',
    unlock: 'A aba Melhorias desde o começo, com as que você já cumpre o requisito.',
    items: [
      {
        label: 'Compra única por campanha',
        text: 'Cada melhoria é comprada uma vez e some no reset de campanha. Ela dobra um clique, multiplica uma construção ou muda uma regra do jogo.',
      },
      {
        label: 'Elas se multiplicam',
        text: 'Duas melhorias de "dobra o clique" viram x4, não x2. O mesmo vale para bônus de construção, fama, campanha, Estúdio e Lendas.',
        example: 'Clique de 1 → 2 com Livro do Jogador → 4 com Dados de Metal.',
      },
      {
        label: 'Comprar tudo',
        text: 'O botão "Comprar tudo" compra da mais barata para a mais cara todas as que você já pode pagar, sem clicar uma a uma.',
      },
      {
        label: 'Melhoria não é bênção',
        text: 'Melhoria vale só nesta campanha. Bênção é comprada com Destino no Prestígio e vale para sempre — inclusive depois de publicar.',
      },
    ],
  },
  {
    id: 'lotes',
    title: 'Comprar, vender e lotes',
    icon: '/icons/gold.svg',
    group: 'inicio',
    items: [
      {
        label: 'Quantidades',
        text: 'Escolha x1, x10, x100 ou Max. O Max compra o máximo que o seu saldo permite, limitado a 1.000 unidades por clique.',
      },
      {
        label: 'Vender devolve 50%',
        text: 'No modo Vender, cada unidade devolve metade do que você pagou por ela. Serve para trocar de estratégia sem perder tudo.',
        example: 'Três Mesas custaram 10 + 11 + 13 = 34; vender as três devolve 17 jogadores.',
      },
      {
        label: 'O preço do lote é a soma, não a média',
        text: 'Comprar 10 não custa 10x o preço atual: cada unidade cobra o próprio preço, então o lote sai mais caro que a primeira. O botão Max só aceita o que cabe no saldo.',
      },
    ],
  },
  {
    id: 'conquistas',
    title: 'Conquistas e fama',
    icon: '/icons/trophy.svg',
    group: 'inicio',
    unlock: 'No menu ⋯ Mais desde o começo.',
    items: [
      {
        label: '368 conquistas, +2% cada',
        text: 'Cada conquista dá +2% de produção permanente (ou +4% com a bênção Fama Dobrada). Elas nunca são perdidas em resets, publicações ou importações.',
        example: 'A conquista de 10 Mesas de Jogo dá +2% para sempre — e ainda existem 367.',
      },
      {
        label: 'Categorias',
        text: 'O painel separa Geral, Construções, Prestígio, Editora, Artífice, Grimório, Dados, Estúdio e Sinergias, com busca sem acento, filtro de bloqueadas e barra de progresso.',
      },
      {
        label: 'Marcos',
        text: 'Cada construção tem 6 marcos (até 1.000 unidades) e o Estúdio rende 9 conquistas próprias. Não precisa decorar: o painel mostra o que falta.',
      },
      {
        label: 'Sinergias também contam',
        text: 'Conjuntos temáticos de construções dão bônus global enquanto você tiver uma de cada — e as conquistas de sinergia entram na fama como qualquer outra.',
      },
      {
        label: '28 conquistas-sombra',
        text: 'São segredos que não dão fama: jogar de madrugada, nunca rolar o D20, encher o Grimório, publicar 100 sagas. Oito delas são de cauda longa (1.000 campanhas, 27.777 Dados Dourados, três anos de taverna). Elas só aparecem na aba Sombra depois da primeira descoberta.',
        example: 'A primeira conquista-sombra pode ser a de manter as nove páginas do Grimório ocupadas ao mesmo tempo.',
      },
    ],
  },
  {
    id: 'dourados',
    title: 'Dados Dourados',
    icon: '/icons/golden-d20.svg',
    group: 'sistemas',
    unlock: 'Aparecem sozinhos desde o começo, a cada 60–150 segundos.',
    items: [
      {
        label: 'Aparecimento',
        text: 'Um D20 dourado surge a cada 60–150 segundos e fica 14 segundos na tela (21 com a bênção Ímã Dourado). Melhorias e Sorte Escrita encurtam o intervalo; o d10 é neutro, e d12/d20 trocam dados dourados por cliques mais fortes.',
      },
      {
        label: 'Sete efeitos',
        text: 'Frenesi (produção x7 por 20s), Bênção do Mestre (produção e clique x3 por 15s), Fúria (clique x777 por 12s), Sorte do Bardo (jogadores e ouro na hora), Chuva de Dados (6 dados), Especial de Construção (cópias grátis) e Jackpot do Dragão.',
        example: 'Com 100 jogadores/s, o Frenesi rende 14 mil em 20s — em vez dos 2 mil normais.',
      },
      {
        label: 'Chuva de dados',
        text: 'Cada dado da tempestade paga 30 segundos de jogadores, ouro, dados e inspiração. Clique em todos antes que sumam.',
      },
    ],
  },
  {
    id: 'd20',
    title: 'Minijogo de D20 e conjuntos',
    icon: '/icons/dice.svg',
    group: 'sistemas',
    unlock: 'O botão Dados aparece quando você ganha o primeiro dado.',
    items: [
      {
        label: 'Custo',
        text: 'A rolagem custa dados: cerca de 15 segundos da sua produção de dados, com piso de 10 no início. Vantagem rola dois d20 e usa o melhor, custando 2,5x. A produção de dados fica fora dos multiplicadores globais e cresce em log acima de 1.000/s, então o caixa nunca vira bilhão.',
      },
      {
        label: 'O que cada resultado dá',
        text: '1 falha crítica (nada), 2–10 ouro, 11–15 inspiração, 16–19 produção x3 por 20s, 20 crítico: produção x5 por 30s, +1 Destino e inspiração.',
        example: 'Um 20 com 100 jogadores/s rende 15 mil jogadores nos 30s, além do Destino.',
      },
      {
        label: 'Seis dados para colecionar',
        text: 'd4, d6, d8, d10, d12 e d20. Só um fica equipado: dados pequenos dão mais críticos e mais dados dourados; dados grandes dão cliques mais fortes.',
      },
      {
        label: 'Desbloqueio por campanhas',
        text: 'Só o d4 vem de graça. d6 com 1 campanha, d8 com 2, d10 com 3, d12 com 5 e d20 com 8. O que já foi desbloqueado nunca é perdido, nem ao publicar.',
      },
    ],
  },
  {
    id: 'grimorio',
    title: 'Grimório de Tramas',
    icon: '/icons/scroll.svg',
    group: 'sistemas',
    unlock: 'O botão Grimório aparece com a primeira inspiração.',
    items: [
      {
        label: 'Páginas',
        text: 'São de 4 a 9 páginas, liberadas com campanhas e bênçãos. Plantar custa inspiração; colher rende recursos, bônus ou Destino.',
      },
      {
        label: 'Cada trama tem seu ritmo',
        text: 'De 2 minutos (Rumor de Taverna) a 30 minutos (Lenda Eterna); híbridos ficam entre 5 e 35. Sinergia, bênçãos e Roteiro Afiado encurtam o relógio.',
      },
      {
        label: 'O preço acompanha a colheita',
        text: 'O custo em inspiração é o maior entre o preço base e uma fatia da sua produção de ideias por segundo. Quem produz mais ideias paga mais — e recebe mais.',
      },
      {
        label: 'Maldições cobram o atalho',
        text: 'Mapa Rasgado, Maldição Antiga, Profecia Maldita e Maldição Eterna cortam a produção de ideias enquanto crescem (25% a 60%, somando no máximo 70%). O cartão avisa o corte.',
      },
      {
        label: 'Vizinhos ajudam',
        text: 'Duas tramas iguais em páginas vizinhas crescem 40% mais rápido e rendem 50% mais na colheita. Vale planejar o tabuleiro.',
      },
      {
        label: 'Híbridos e aceleração',
        text: 'Duas tramas diferentes e maduras vizinhas cruzam na colheita: são 13 híbridos no total, e os descobertos ficam para sempre. Cinco dados adiantam 30s de crescimento.',
      },
      {
        label: 'Tutorial próprio',
        text: 'Na primeira visita o Grimório abre um tour de 9 passos só dele; o botão Tutorial no topo repete quando quiser, sem mexer no tour principal.',
      },
    ],
  },
  {
    id: 'estudio',
    title: 'Estúdio de Ideias',
    icon: '/icons/inspiration.svg',
    group: 'sistemas',
    unlock: 'O botão Ideias aparece com a primeira inspiração.',
    items: [
      {
        label: 'Cinco manuscritos',
        text: 'Rascunho Eterno (+5% produção global), Punho Criativo (+8% clique), Fluxo de Ideias (+10% inspiração), Sorte Escrita (+4% dados dourados) e Roteiro Afiado (+5% velocidade de trama, até +100%).',
      },
      {
        label: 'Sem nível máximo',
        text: 'Cada nível seguinte custa 1,5x a 1,8x mais inspiração. É um dos melhores lugares para investir quando a inspiração começa a sobrar.',
        example: 'Fluxo nível 1 custa 80; o nível 2 custa 128; o 3, 205.',
      },
      {
        label: 'Permanente de verdade',
        text: 'Os níveis sobrevivem a campanhas e publicações, e o Estúdio tem 9 conquistas próprias.',
      },
    ],
  },
  {
    id: 'sinergias',
    title: 'Sinergias de construções',
    icon: '/icons/table.svg',
    group: 'sistemas',
    items: [
      {
        label: 'Como ativam',
        text: 'Cada sinergia pede pelo menos uma unidade de três construções específicas. Enquanto as três existirem, o bônus é permanente e entra no multiplicador global.',
        example: 'Mesa Posta = Taverna + Bardo Viajante + Lanchonete, uma de cada: +15% de produção.',
      },
      {
        label: 'As oito sinergias',
        text: 'Mesa Posta (+15%), Arsenal Arcano (+20%), Corte Feérica (+20%), Além do Véu (+25%), Forja do Mundo (+25%), Alta Sociedade (+20%), Bestiário (+30%) e A Mesa de Tudo (+50%).',
      },
      {
        label: 'Onde ver',
        text: 'A faixa de sinergias fica no topo da aba Construções: chips dourados estão ativos, chips apagados mostram no tooltip quais construções faltam.',
      },
    ],
  },

  {
    id: 'prestigio',
    title: 'Prestígio (campanha)',
    icon: '/icons/fate.svg',
    group: 'progressao',
    unlock: 'Surge no menu ⋯ Mais com 100 mil jogadores ganhos na campanha.',
    items: [
      {
        label: 'Como funciona',
        text: 'Resetar a campanha troca jogadores, ouro, dados, inspiração e construções por pontos de Destino. Cada década de jogadores ganhos na campanha vale 1 ponto, então o ganho cresce devagar: a produção, as melhorias e as conquistas ficam; as construções e recursos voltam ao zero.',
        example: 'Com 1 milhão de jogadores ganhos, um reset rende 4 Destino; com 10 milhões, 6. Cada 3 tipos de construção de Destino (Portal Planar em diante) somam +1 ponto, até +4, e o Destino passivo rende uma campanha a cada 12 horas no máximo.'
      },
      {
        label: 'O que o Destino compra',
        text: 'Bênçãos permanentes no Prestígio: mais produção, mais clique, dados dourados melhores, Grimório mais rápido, entre outras. Algumas só aparecem com campanhas.',
      },
      {
        label: 'O que sobrevive sempre',
        text: 'Conquistas, Estúdio, dados desbloqueados, sementes descobertas, híbridos e Lendas sobrevivem. Nada disso é perdido ao resetar uma campanha.',
      },
      {
        label: 'Quando resetar',
        text: 'Quando a próxima compra custar mais do que a produção permite em tempo razoável. O painel mostra quantos jogadores faltam para o próximo Destino, e a confirmação lista o que você ganha, perde e mantém antes de resetar.',
      },
    ],
  },
  {
    id: 'publicar',
    title: 'Publicação (saga)',
    icon: '/icons/crown.svg',
    group: 'progressao',
    unlock: 'Surge após 10 campanhas (5 por Lenda).',
    items: [
      {
        label: 'O que é',
        text: 'Publicar a saga zera bênçãos, Destino, campanhas e construções, mas dá Lendas (1 a cada 5 campanhas, +1 com Epílogo) e pontos de Editora. É o reset mais profundo.',
      },
      {
        label: 'O que sobrevive',
        text: 'Lendas, Editora, Estúdio, dados, sementes, híbridos, conquistas e a flag do Conselheiro. O Contramestre também fica, porque é pago em Lendas.',
      },
      {
        label: 'Quando publicar',
        text: 'Quando o ganho de Destino por campanha estiver estagnado e as Lendas novas valerem mais que as bênçãos atuais. O painel mostra quantas campanhas faltam.',
      },
    ],
  },
  {
    id: 'editora',
    title: 'Editora',
    icon: '/icons/scroll.svg',
    group: 'progressao',
    unlock: 'Aparece após a primeira publicação, no menu ⋯ Mais.',
    items: [
      {
        label: 'Pontos de Editora',
        text: 'Cada publicação dá pontos conforme a quantidade de campanhas concluídas. Eles compram melhorias permanentes da Editora.',
      },
      {
        label: 'Melhorias da Editora',
        text: 'Roteiro Afiado (tramas mais rápidas), Epílogo (+1 Lenda por publicação), Fama Dobrada (+4% por conquista), Ímã Dourado (dados dourados duram mais) e outras.',
      },
      {
        label: 'São permanentes de verdade',
        text: 'A Editora sobrevive a tudo: campanhas, resets e publicações. É a única camada que nunca zera.',
      },
    ],
  },
  {
    id: 'regras',
    title: 'Campanhas com regra',
    icon: '/icons/shield.svg',
    group: 'progressao',
    unlock: 'Aparece no Prestígio após a primeira campanha.',
    items: [
      {
        label: 'Escolha a regra antes do reset',
        text: 'No painel de Prestígio você escolhe uma regra para a próxima campanha. Ela vale a partir do próximo reset, não da atual.',
      },
      {
        label: 'Três regras',
        text: 'Mãos Atadas (cliques valem 0, +25% produção e +5% Destino), Mesa Enxuta (até 6 tipos de construção por vez, +60% produção) e Fé Nua (sem bênçãos, +15% produção e +20% Destino).',
      },
      {
        label: 'Recompensa ao concluir',
        text: 'Concluir a campanha paga o bônus da regra em produção e Destino, acumulando até 10 campanhas por regra. A regra ativa aparece na topbar.',
      },
      {
        label: 'Restrições reais',
        text: 'Mãos Atadas zera o clique; Mesa Enxuta trava o 7º tipo — venda um tipo inteiro para abrir espaço, e a loja sugere o de menor contribuição; Fé Nua desliga as bênçãos compradas. O Contramestre e o simulador respeitam as três.',
      },
    ],
  },
  {
    id: 'foreman',
    title: 'Contramestre',
    icon: '/icons/crown.svg',
    group: 'progressao',
    unlock: 'Aparece em Publicar após a primeira Lenda.',
    items: [
      {
        label: 'O que faz',
        text: 'Compra sozinho melhorias baratas, construções de bom retorno, cuida do Grimório e rola dados com folga. Quatro níveis, pagos em Lendas.',
      },
      {
        label: 'Os quatro níveis',
        text: 'I (1 Lenda): melhorias que cabem no saldo. II (3): também a construção de melhor retorno. III (6): também colhe tramas maduras e planta a melhor semente. IV (10): também rola dados e resolve até 3 Mesas ao Vivo por ausência longa.',
      },
      {
        label: 'Custo real',
        text: 'Cada Lenda gasta no Contramestre deixa de dar +5% de produção (o bônus de Lenda gasta). É um trade-off, não uma compra grátis.',
      },
      {
        label: 'Chefes offline',
        text: 'Só no nível IV, e só após 30 minutos ausente: até 3 Mesas ao Vivo resolvidas automaticamente, sem bônus de pressa. Aparecem nas Crônicas.',
      },
    ],
  },
  {
    id: 'conselheiro',
    title: 'Conselheiro',
    icon: '/icons/scroll.svg',
    group: 'progressao',
    unlock: 'Aparece após a primeira campanha concluída.',
    items: [
      {
        label: 'O que é',
        text: 'Um painel que diz qual compra rende mais na sua situação atual: construção, melhoria, bênção ou trama. Serve de guia quando a lista fica grande.',
      },
      {
        label: 'Como usar',
        text: 'Escolha um objetivo (jogadores, ouro, inspiração, dados, bênçãos, construções ou Grimório) e ele aponta a melhor compra e quanto tempo ela leva para se pagar.',
      },
      {
        label: 'Painel lateral',
        text: 'Depois da primeira campanha, um cartão recolhível no canto inferior direito mostra a dica mais urgente e a compra recomendada, com botão Comprar. O painel completo fica no botão do Conselheiro.',
      },
    ],
  },
  {
    id: 'chefes',
    title: 'Mesas ao Vivo (chefes)',
    icon: '/icons/table.svg',
    group: 'fim',
    unlock: 'Aparecem a partir de 5 mil jogadores ganhos na campanha.',
    items: [
      {
        label: 'Como funcionam',
        text: 'Um chefe senta à mesa por 45 segundos. Clique nele para causar dano; ao ser derrotado, ele solta recompensas (jogadores, ouro, dados, inspiração ou Destino).',
      },
      {
        label: 'Bônus de pressa',
        text: 'Derrotar em menos de 10 segundos dá +50% de recompensa. O timer mostra o tempo restante e a barra de vida.',
      },
      {
        label: 'Recompensa de Destino',
        text: 'Chefes só dão Destino a partir da 3ª campanha. Antes, rendem só recursos. Cada vitória entra nas Crônicas.',
      },
      {
        label: 'Contramestre IV',
        text: 'Com o Contramestre IV, até 3 chefes são resolvidos automaticamente após 30 minutos ausente, sem bônus de pressa.',
      },
    ],
  },
  {
    id: 'goblins',
    title: 'Goblins',
    icon: '/icons/gold.svg',
    group: 'fim',
    unlock: 'Aparecem a partir de 5 mil jogadores ganhos na campanha.',
    items: [
      {
        label: 'O que fazem',
        text: 'Goblins grudam na taverna e roubam produção enquanto não são expulsos. Clique neles para afugentá-los.',
      },
      {
        label: 'Recompensa',
        text: 'Expulsar um goblin dá ouro e às vezes dados ou inspiração. Ignorá-los é perder produção, não é game over.',
      },
    ],
  },
  {
    id: 'artifice',
    title: 'Artífice',
    icon: '/icons/dice.svg',
    group: 'fim',
    unlock: 'Aparece após a primeira publicação, no menu ⋯ Mais.',
    items: [
      {
        label: 'O que é',
        text: 'Um sistema avançado de crafting com dados especiais. O Dado de Artífice é o mais raro e só aparece depois da publicação.',
      },
      {
        label: 'Como usar',
        text: 'Combine dados e recursos para criar melhorias de alto nível que não existem no jogo base. É a camada de fim de jogo.',
      },
    ],
  },
  {
    id: 'familiar',
    title: 'Familiar',
    icon: '/icons/crown.svg',
    group: 'fim',
    unlock: 'Aparece após a primeira campanha, no menu ⋯ Mais.',
    items: [
      {
        label: 'O que é',
        text: 'Um companheiro que dá bônus passivos enquanto está ativo. Escolha a aura que mais combina com sua estratégia.',
      },
      {
        label: 'Auras',
        text: 'Cada aura multiplica um recurso ou acelera uma mecânica. Trocar de aura é livre e instantâneo.',
      },
    ],
  },
  {
    id: 'festival',
    title: 'Festival Mensal',
    icon: '/icons/trophy.svg',
    group: 'fim',
    unlock: 'Aparece após a primeira campanha, no menu ⋯ Mais.',
    items: [
      {
        label: 'O que é',
        text: 'Um evento mensal com tiers de recompensa. Quanto mais você joga no mês, mais alto sobe e maiores os prêmios.',
      },
      {
        label: 'Recompensas',
        text: 'Cada tier dá recursos, dados ou bônus temporários. O progresso do mês é salvo e não é perdido em resets.',
      },
    ],
  },
  {
    id: 'panteao',
    title: 'Panteão',
    icon: '/icons/crown.svg',
    group: 'fim',
    unlock: 'Aparece após 3 campanhas, no menu ⋯ Mais.',
    items: [
      {
        label: 'O que é',
        text: 'Dois deuses se sentam à mesa. Cada um multiplica um recurso e corta outro: escolha o par que menos atrapalha sua estratégia.',
      },
      {
        label: 'Troca livre',
        text: 'Mudar de deus é livre, mas o efeito é imediato. Planeje antes de trocar no meio de uma campanha.',
      },
    ],
  },
  {
    id: 'pesquisa',
    title: 'Centro de Pesquisa',
    icon: '/icons/scroll.svg',
    group: 'fim',
    unlock: 'Aparece no Prestígio após comprar a bênção Centro de Pesquisa (10 Destino).',
    items: [
      {
        label: 'Cinco projetos',
        text: 'Cada projeto custa Destino e abre uma linha de pesquisa com bônus permanentes. O último libera a Taverna Insaciável.',
      },
      {
        label: 'Pesquisa leva tempo',
        text: 'Cada projeto tem um custo em Destino e um tempo de conclusão. O progresso é salvo e sobrevive a resets de campanha.',
      },
    ],
  },
  {
    id: 'larvas',
    title: 'Taverna Insaciável (larvas)',
    icon: '/icons/tavern.svg',
    group: 'fim',
    unlock: 'Aparece após concluir o último projeto do Centro de Pesquisa.',
    items: [
      {
        label: 'O que são',
        text: 'Larvas que grudam na taverna e sugam parte dos jogadores. Clique nelas para estourar e receber de volta o que guardaram, com 10% de juros.',
      },
      {
        label: 'Vale a pena deixar',
        text: 'Larvas não roubam tudo: parte do que elas comem volta multiplicada ao estourar. Deixar algumas vivas pode ser mais lucrativo que matar todas.',
      },
      {
        label: 'Inspiração declarada',
        text: 'São a versão da Taverna do Cookie Clicker: criaturas que comem e devolvem mais. A inspiração é assumida no README e na Ajuda.',
      },
    ],
  },
  {
    id: 'cronicas',
    title: 'Crônicas',
    icon: '/icons/scroll.svg',
    group: 'referencia',
    unlock: 'No menu ⋯ Mais desde o começo.',
    items: [
      {
        label: 'O que é',
        text: 'Um diário dos seus marcos: campanhas, publicações, chefes, colheitas, pesquisas e chefes offline do Contramestre. Guarda até 60 entradas.',
      },
      {
        label: 'Sem duplicatas',
        text: 'Cada marco é registrado uma vez. O diário não cresce com ruído: só eventos que importam.',
      },
    ],
  },
  {
    id: 'diario',
    title: 'Mesa do Dia',
    icon: '/icons/trophy.svg',
    group: 'referencia',
    unlock: 'No menu ⋯ Mais, junto com as Crônicas.',
    items: [
      {
        label: 'Desafio diário',
        text: 'Um desafio determinístico por data (cliques, chefes ou colheitas). Completar dá recompensa em ouro ou dados.',
      },
      {
        label: 'Cartão de compartilhamento',
        text: 'Gere um cartão 1200×630 com seu progresso e compartilhe ou baixe. Tudo é gerado no navegador, sem servidor.',
      },
      {
        label: 'Selo na topbar',
        text: 'O botão Crônicas ganha um selo "dia" quando o desafio está completo e ainda não foi resgatado.',
      },
    ],
  },
  {
    id: 'save',
    title: 'Save, nuvem e abas',
    icon: '/icons/scroll.svg',
    group: 'referencia',
    items: [
      {
        label: 'Save local',
        text: 'O jogo salva automaticamente a cada 2 segundos e ao fechar a aba. O save fica no navegador (localStorage), e Opções mostra há quanto tempo foi a última gravação, com o botão Salvar agora.',
      },
      {
        label: 'Exportar e importar arquivo',
        text: 'Em Opções você copia o texto, baixa um .json ou escolhe um arquivo para importar. O arquivo é a forma mais portátil de levar a taverna para outro navegador.',
      },
      {
        label: 'Backup',
        text: 'Na primeira gravação da sessão é criado um backup. Se o save principal corromper, o jogo recupera do backup.',
      },
      {
        label: 'Nuvem',
        text: 'Se você entrar com conta, o save pode ser sincronizado. Conflitos são resolvidos manualmente em Opções, comparando última gravação e tempo de jogo.',
      },
      {
        label: 'Duas abas',
        text: 'Abrir o jogo em duas abas ao mesmo tempo mostra um aviso "2 abas". Jogue em uma só para evitar sobrescrita.',
      },
      {
        label: 'Ganho offline',
        text: 'Ao voltar, o jogo calcula o que você teria produzido enquanto estava fora, com teto de 8 horas (12 em alguns casos).',
      },
      {
        label: 'Acessibilidade e números',
        text: 'Opções permite trocar o formato dos números (abreviado, científico ou completo), ligar alto contraste e reduzir movimento. O jogo também respeita prefers-reduced-motion do sistema.',
      },
      {
        label: 'Desfazer compra',
        text: 'Compras, vendas em lote e o botão Comprar tudo mostram um aviso por 5 segundos com Desfazer. Use se comprou ou vendeu a quantidade errada.',
      },
    ],
  },
  {
    id: 'glossario',
    title: 'Glossário rápido',
    icon: '/icons/scroll.svg',
    group: 'referencia',
    items: [
      { label: 'Campanha', text: 'Uma rodada do jogo, do zero até o reset de prestígio.' },
      { label: 'Prestígio', text: 'Reset de campanha que dá Destino.' },
      { label: 'Publicação', text: 'Reset mais profundo que dá Lendas e pontos de Editora.' },
      { label: 'Lenda', text: 'Moeda de publicação; cada 5 campanhas viram 1 Lenda.' },
      { label: 'Bênção', text: 'Melhoria permanente comprada com Destino.' },
      { label: 'Trama', text: 'Plantação do Grimório com tempo e recompensa.' },
      { label: 'Híbrido', text: 'Trama criada pelo cruzamento de duas tramas maduras.' },
      { label: 'Larva', text: 'Criatura que rouba produção e devolve mais ao ser estourada.' },
      { label: 'Contramestre', text: 'Automação paga em Lendas.' },
      { label: 'Regra de campanha', text: 'Modificador opcional que paga bônus ao concluir.' },
      { label: 'Crônica', text: 'Entrada do diário de marcos.' },
      { label: 'Mesa do Dia', text: 'Desafio diário com recompensa.' },
    ],
  },
  {
    id: 'inspiracao',
    title: 'Inspiração declarada',
    icon: '/icons/scroll.svg',
    group: 'referencia',
    items: [
      {
        label: 'Cookie Clicker',
        text: 'Altamente inspirado em Cookie Clicker (Orteil e Dashnet): construções, melhorias, dados dourados, conquistas e prestígio seguem a escola do clássico. A Taverna Insaciável e suas larvas são ideia própria deste jogo.',
      },
      {
        label: 'Projeto de fã',
        text: 'Sem afiliação com os criadores de Cookie Clicker. Feito por fã, para fãs de idle games.',
      },
    ],
  },
];
