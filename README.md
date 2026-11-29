# Tabletop Tavern

Idle clicker de taverna de RPG: você hospeda sessões, contrata construções, junta
dados, escreve histórias e recomeça a campanha com bênçãos permanentes. É um
jogo de navegador — roda inteiro no cliente, sem servidor obrigatório.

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
| Taverna Faminta (larvas, as "wrinklers") | bênção Centro de Pesquisa comprada com Destino + pesquisa Uma Só Mente |
| Conquistas, Crônicas, Ajuda, Opções | desde o começo, no menu `⋯ Mais` |

O Conselheiro e as larvas não caem do céu: os dois são pagos com prestígio. O
Conselheiro abre junto com a primeira campanha; as larvas exigem a bênção do
Centro de Pesquisa (comprada com Destino) e o fim da linha de cinco pesquisas,
que termina em Uma Só Mente. Antes disso, nenhuma larva aparece.

Os marcos vivem em `src/utils/unlocks.ts`; mudar um limite ali muda o botão, o
aviso e nada mais. Saves antigos continuam vendo tudo o que já desbloquearam.

O laço principal é: clicar para ganhar jogadores → comprar construções e
melhorias → juntar ouro, dados e inspiração → cumprir Mesas ao Vivo (chefes) →
**prestígio** (recomeça a corrida, guarda bênçãos e Destino) → **publicar**
(10 campanhas viram Lendas e pontos de Editora, a segunda camada de reset).

## Estrutura

```
src/
  App.tsx              orquestração: laço do jogo, timers, nuvem, modais
  types.ts             tipos do estado e dos dados
  data/gameData.ts     conteúdo: construções, melhorias, bênçãos, sementes...
  data/helpContent.ts  textos de ajuda
  data/tutorial.ts     passos do tutorial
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

## Testes

`npm test` cobre o que mais dói quando quebra:

1. custos, compra em lote, venda e a regra que limita tipos de construção;
2. reset de prestígio e de publicação (o que zera e o que é permanente);
3. cruzamento de sementes no Grimório e descoberta de híbridos;
4. formato do save, migração de save velho, backup e ganho offline.

Os testes importam o código-fonte direto (`tests/*.test.ts`), sem duplicar
regras. Ao mexer numa dessas áreas, rode `npm test` e `npm run build`.

## PWA

`public/manifest.webmanifest` e `public/sw.js` deixam o jogo instalável e
offline depois da primeira visita. O service worker só é registrado em produção
(`import.meta.env.PROD`) e em HTTPS.
