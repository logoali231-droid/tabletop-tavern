# Tabletop Tavern

Idle clicker de taverna de RPG: você hospeda sessões, contrata construções, junta
dados, escreve histórias e recomeça a campanha com bênçãos permanentes. É um
jogo de navegador — roda inteiro no cliente, sem servidor obrigatório.

## Capturas de tela

As capturas usadas para revisar a interface ficam em [`artifacts/`](artifacts/):
painel do Conselheiro, árvores de pesquisa, colônias, modais e telas estreitas
(360–432 px).

## Como rodar

```bash
npm install
npm run dev        # http://localhost:5173
```

Requisitos: Node 18+ (o runner de testes usa `node --test`, disponível a partir
do Node 18). O projeto usa React 18 + TypeScript + Vite.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento com hot reload. |
| `npm run build` | `tsc` (sem emitir) + build de produção em `dist/`. |
| `npm test` | Roda a suíte de testes (`tests/*.test.ts`). |
| `npm run sim -- 8 3` | Simula 8 horas de jogo a 3 cliques/s e imprime a progressão. |
| `npm run sim -- 8 3 --rule=noClicks` | A mesma simulação com uma regra de campanha ativa. |
| `npm run sim -- 8 3 --seed=42 --json` | Saída JSON reproduzível: mesma seed, mesmo resultado. |
| `npm run sim -- 48 3 --hold-publish --prestige-every=15` | Mede a árvore de 47 bênçãos: segura a publicação (que zera bênçãos) e reseta a cada 15 min. |
| `npm run preview` | Serve o build de produção localmente. |

`npm test` não adiciona dependências: os testes são TypeScript e o esbuild (já
usado pelo Vite) gera um bundle temporário em `.tavern-tests/`, executado pelo
runner nativo do Node.

## Como jogar (e o que é revelado quando)

O jogo tem muitas camadas, então elas aparecem aos poucos. Cada sistema ganha um
botão só quando o marco de entrada é alcançado, e um aviso conta o que ele faz:

| Sistema | Aparece quando |
| --- | --- |
| Estúdio de Ideias, Grimório de Tramas | você ganha a primeira inspiração |
| Mesa de Dados | você ganha o primeiro dado |
| Dados de Artífice | ganha o primeiro Dado de Artífice (ou compra maestria) |
| Prestígio | 100 mil jogadores na vida (ou a primeira campanha) |
| Publicar saga | termina a primeira campanha |
| Familiar | termina a primeira campanha |
| Festival do Mês | 100 mil jogadores na vida (ou a primeira campanha) |
| Panteão | três campanhas concluídas |
| Editora | a primeira saga publicada |
| Conselheiro | a primeira campanha concluída (é recompensa de prestígio) |
| Taverna Insaciável (larvas) | bênção Centro de Pesquisa comprada com Destino + pesquisa Fome Coletiva |
| Recompensa diária | desde o começo, no ícone da moeda no topo |
| Missões | desde o começo, na aba Missões da loja |
| Conquistas, Crônicas, Ajuda, Opções | desde o começo, no menu `⋯ Mais` |

O Conselheiro e as larvas não caem do céu: os dois são pagos com prestígio. O
Conselheiro abre junto com a primeira campanha; as larvas exigem a bênção do
Centro de Pesquisa (comprada com Destino) e o fim da linha de cinco pesquisas,
que termina em Fome Coletiva. Antes disso, nenhuma larva aparece.

Os marcos vivem em `src/utils/unlocks.ts`; mudar um limite ali muda o botão, o
aviso e nada mais. Saves antigos continuam vendo tudo o que já desbloquearam.

O laço principal é: clicar para ganhar jogadores → comprar construções e
melhorias → juntar ouro, dados e inspiração → cumprir Mesas ao Vivo (chefes) →
**prestígio** (recomeça a corrida, guarda bênçãos e Destino) → **publicar**
(10 campanhas viram Lendas e pontos de Editora, a segunda camada de reset).

Fora da corrida, a recompensa diária paga um recurso por dia num ciclo de sete
(o sétimo dá 1 Destino e meia hora de produção) e a aba Missões da loja paga
objetivos de entrada — e, mais adiante, metas de meio de jogo ligadas a prestígio,
sagas publicadas e Mesas ao Vivo — uma única vez cada. Cada prêmio é um piso fixo mais alguns
minutos da produção atual da taverna — 5 min nos dias 1–4, 15 min nos dias 5–6 —,
então ele cresce junto com a campanha e não vira troco no meio ou no fim do jogo.
Os dois sobrevivem a resets e a saves antigos.

## Estrutura

```
src/
  App.tsx              orquestração: laço do jogo, timers, nuvem, modais
  types.ts             tipos do estado e dos dados
  data/gameData.ts     conteúdo: construções, melhorias, bênçãos, sementes...
  data/helpContent.ts  textos de ajuda
  data/tutorial.ts     passos do tutorial e micro-tours
  data/shadowAchievements.ts  conquistas-sombra escondidas
  utils/game.ts        regras puras: economia, produção, prestígio, chefes...
  utils/save.ts        persistência: formato, backup, migração, ganho offline
  utils/unlocks.ts     revelação progressiva dos sistemas
  utils/advisor.ts     sugestões de próximo passo
  utils/cloudSave.ts   save na nuvem (MantleDB)
  utils/format.ts      números e tempo
  components/          interface (um arquivo por painel)
  index.css            estilos
scripts/
  simulate.ts          simulador de progressão (fora do build do jogo)
  test.mjs             runner da suíte de testes
tests/                 testes de economia, prestígio, grimório e persistência
```

As funções de `game.ts` são puras: recebem o estado, devolvem um estado novo e
não tocam em `localStorage` nem no DOM. É isso que permite rodar o simulador e
os testes sem navegador.

## Save e sincronização

- O progresso é salvo no `localStorage` a cada poucos segundos e ao esconder ou
  fechar a aba. O formato tem `SAVE_VERSION`; saves antigos são migrados em
  `normalizeSave` (em `utils/save.ts`), que ignora lixo em vez de quebrar.
- A primeira gravação de cada sessão guarda uma cópia de segurança. Se o save
  principal ficar ilegível, o jogo recupera o backup e avisa.
- Abrir o jogo em duas abas é detectado (`storage` + `BroadcastChannel`) e
  avisado na barra superior.
- A nuvem (opcional, em Opções) compara `lastSeen` e `playTime` antes de enviar:
  se os dois lados têm progresso diferente, nada é sobrescrito sem escolha.
- O ganho offline é pago ao carregar, com teto de 8h (24h/72h com bênçãos e
  eficiência de 50%/100%/150%), e o Contramestre pode resolver Mesas ao Vivo
  durante a ausência.

## Progressão e balanceamento

`npm run sim` roda as funções puras do jogo em Node e imprime:

- tempo até cada marco (primeira campanha, primeira Lenda, potências de jogadores);
- quando cada construção é desbloqueada, comprada pela primeira vez e comprada
  pela última vez (ou seja, quando deixa de valer a pena);
- duração de cada campanha e a aceleração entre a primeira e as últimas;
- pontos mortos (trechos sem nenhuma compra possível).

Use-o antes de mexer em custos, bênçãos ou bônus: uma mudança pequena em
`COST_GROWTH`, `FATE_PLAYERS_PER_POINT` ou nos multiplicadores aparece em
minutos de campanha. O simulador não joga com goblins, larvas, eventos de sorte
nem cliques em Mesas ao Vivo: ele mede a espinha da economia, não a sorte.

Com `--json`, a saída é um objeto com marcos, histórico de campanhas e o estado
final — bom para comparar cenários em planilha. A tabela abaixo é uma foto de
8 horas a 3 cliques/s, seed 42; ela muda quando a economia muda.

| Regra | 1ª campanha | 10ª campanha | Resets | Publicações | Tempo morto |
| --- | --- | --- | --- | --- | --- |
| Campanha livre | 57m | 3h32 | 20 | 2 | 33m |
| Mãos Atadas | 1h09 | 2h59 | 29 | 2 | 31m |
| Mesa Enxuta | 57m | 2h11 | 22 | 2 | 3h23 |
| Fé Nua | 57m | 3h03 | 31 | 3 | 41m |

O Destino por campanha cresce **uma década por ponto**: 100 mil jogadores
rendem 1, 1 milhão rende 2, 10 milhões rendem 3. A curva é logarítmica de
propósito — uma campanha muito funda paga dezenas de Destino, nunca milhares.
Os bônus do Amplificador, das Lendas, da Editora e das regras multiplicam os
pontos já calculados (antes entravam dentro do log e quase nunca viravam um
ponto a mais), cada tipo de construção de Destino soma +1 ponto por campanha e o
Destino passivo rende no máximo uma campanha a cada 12h. Por
isso o tempo morto da Mesa Enxuta subiu: o simulador só reseta ao juntar 3
Destino, e agora isso exige 10 milhões de jogadores na campanha. Na prática o
painel libera o reset com 1 Destino, e a regra não muda. Use a tabela como
comparação entre cenários, não como nota de balanceamento absoluta.

### A árvore de bênçãos

Publicar a saga zera bênçãos e Destino, então a árvore é uma corrida dentro da
saga. Para medir o ritmo dela, o simulador tem dois modos próprios:
`--hold-publish` (não publica) e `--prestige-every=<min>` (reseta no relógio, como
quem joga em blocos).

A curva de custos vai de **1 a 65 Destino** (total 798). As 37 bênçãos que o
simulador alcança — as outras 10 dependem de Dados, Grimório e pesquisa, que ele
não joga — saem assim, com reset a cada 15 min e sem publicar:

| Bênção | Antes (1–150, total 1258) | Agora (1–65, total 798) |
| --- | --- | --- |
| 30ª | 20h33 | 15h48 |
| 37ª | 35h03 | 22h18 |

A coluna Antes é a medição da curva 1–150 na economia anterior; a coluna Agora
foi remedida depois de os bônus de Destino passarem a multiplicar os pontos.
Com a curva nova a 10ª bênção sai em 5h03 e a 20ª em 9h33. O começo não mudou:
as bênçãos de 1 a 10 custam o mesmo, então a primeira campanha compra as mesmas
coisas. O que encurtou foi o rabo da árvore — as três bênçãos de 80, 90 e 150
sozinhas pediam um quarto de todo o Destino da árvore.

## Preferências e acessibilidade

- **Formato dos números**: abreviado (1,2M), científico (1.2e6) ou completo
  (1.200.000), em Opções.
- **Alto contraste** e **reduzir movimento**, também em Opções; o segundo
  respeita `prefers-reduced-motion` do sistema.
- Alvos de toque de 44px na loja no celular, swipe entre Construções e
  Melhorias, e o Conselheiro vira um painel lateral recolhível no desktop.
- Salvar agora, exportar/importar arquivo `.json` e desfazer compras ou vendas
  em lote por 5 segundos.

## Conquistas-sombra

São 20 conquistas escondidas que não dão fama: recompensam hábitos estranhos
(jogar de madrugada, nunca rolar o D20, encher o Grimório, publicar 100 sagas).
Elas só aparecem na aba **Sombra** depois da primeira descoberta, e o save as
preserva em campanhas e publicações.

## Testes

`npm test` cobre o que mais dói quando quebra:

1. custos, compra em lote, venda e a regra que limita tipos de construção;
2. reset de prestígio e de publicação (o que zera e o que é permanente);
3. cruzamento de sementes no Grimório e descoberta de híbridos;
4. formato do save, migração de save velho, backup e ganho offline;
5. conquistas-sombra, fama e preferências de exibição no save.

Os testes importam o código-fonte direto (`tests/*.test.ts`), sem duplicar
regras. Ao mexer numa dessas áreas, rode `npm test` e `npm run build`.

## PWA

`public/manifest.webmanifest` e `public/sw.js` deixam o jogo instalável e
offline depois da primeira visita. O service worker só é registrado em produção
(`import.meta.env.PROD`) e em HTTPS.
