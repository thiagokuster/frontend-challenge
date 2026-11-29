# Arquitetura — Kurio

## Decisões

A aplicação é um cliente React. Não há servidor de aplicação: Axios fala com `/api` e o MSW responde. Socket.IO fala com `wss://realtime.kurio.local` e o mesmo worker intercepta o WebSocket usando `@mswjs/socket.io-binding` (`toSocketIo`). O binding cobre o namespace padrão, eventos de texto e o handshake Engine.IO. Não há rooms, acknowledgements nem binário. O cliente responde a pings `2` com `3` para a conexão não cair no timeout do Engine.IO.

O primeiro paint não espera o service worker. As requisições Axios e o socket esperam `waitForApi()`, resolvido quando o worker está ativo.

## Estrutura

```
src/app            casca, router, query client
src/features       catálogo, detalhe, favoritos, carrinho, checkout, pedidos, conta, tempo real
src/shared         contratos zod, HTTP, sessão, dinheiro, UI
src/mocks          banco, handlers REST, socket e painel de cenários
e2e                Playwright
```

Features não importam `src/mocks`. Só `main.tsx` carrega o worker. Contratos zod são a fronteira entre transporte e UI.

## Contratos REST

Base `/api`. Autenticação: `Authorization: Bearer <token>`. Visitante: `X-Guest-Id`. Erro: `{ error: { code, message, fieldErrors?, details?, retryable } }`.

| Recurso | Rotas |
| --- | --- |
| Sessão | `POST /auth/register`, `POST /auth/login`, `GET /auth/session`, `POST /auth/logout` |
| NFTs | `GET /nfts`, `GET /nfts/featured`, `GET /nfts/:id` |
| Favoritos | `GET /favorites`, `PUT /favorites/:id`, `DELETE /favorites/:id` |
| Carrinho | `GET /cart`, `POST /cart/items`, `PATCH /cart/items/:id`, `DELETE /cart/items/:id`, `POST /cart/coupon`, `DELETE /cart/coupon`, `POST /cart/merge` |
| Cotação | `POST /cart/quote` |
| Pedidos | `POST /orders` com `Idempotency-Key`, `GET /orders`, `GET /orders/:id` |
| Perfil | `GET /me`, `PATCH /me`, `PUT /me/avatar`, `DELETE /me/avatar`, `POST /me/password` |
| Carteiras | `GET /wallets`, `POST /wallets`, `PATCH /wallets/:id`, `DELETE /wallets/:id`, `POST /wallets/:id/connect`, `POST /wallets/:id/disconnect`, `GET /wallets/connection` |

Valores em ETH são strings decimais. A aritmética usa `big.js` em `shared/lib/money.ts` e `shared/lib/pricing.ts`, a mesma função no mock e no ajuste otimista do carrinho. A taxa de rede é `0.004` (Ethereum), `0.001` (Polygon) e `0.0005` (Solana).

## Cache

TanStack Query: uma retentativa só para erro de rede ou HTTP 5xx; mutações não repetem. `staleTime` de 30s no catálogo e 0 no carrinho, cotação e pedido. A lista usa `placeholderData: keepPreviousData` e o `signal` do Axios, então uma resposta abortada não substitui a consulta nova.

Chaves privadas incluem `userId` ou `ownerKey`. Login, logout e sessão expirada limpam o cache. A quantidade do carrinho e o favorito são otimistas, com rollback no erro.

## Sessão

O token e o perfil ficam em `localStorage` (`kurio.session`). A senha não. `?reset=1`, aplicado antes do React, apaga o banco simulado, a sessão e as chaves `kurio.order-attempt.*` e `kurio.checkout.*`. No boot, `GET /auth/session` confirma o token. Um 401 autenticado, ou `expiresAt` vencido, limpa a sessão, avisa e volta ao login com `redirect` interno. Rotas de checkout, pedido, favoritos, perfil e carteiras exigem sessão. O carrinho do visitante é fundido no login com `POST /cart/merge`.

## Carrinho e checkout

O carrinho vive no mock, por usuário ou visitante, e sobrevive a refresh. A cotação é a referência do pagamento e a consulta usa `staleTime: 0`. Abrir `/checkout` com o carrinho vazio mostra "Não há cotação para pagar" em vez do formulário. Se um evento `nft.updated` atinge um item do carrinho, ou se a cotação volta com `changes`, o botão de revisão não envia o pedido até "Atualizar cotação". Essa ação revalida estoque e limpa as mudanças.

O pedido nasce `pending` e só vira `confirmed` ou `declined` na simulação. O recibo lê o snapshot gravado no pedido. A confirmação remove do carrinho só as quantidades compradas e baixa o estoque. A recusa preserva o carrinho.

A chave de idempotência fica no `localStorage` até uma resposta terminal. A mesma chave e o mesmo corpo devolvem o mesmo pedido. A mesma chave com outro corpo responde `409 IDEMPOTENCY_KEY_REUSED`. No cenário `order-timeout`, a criação espera 10 segundos (o Axios estoura em 8) e a nova tentativa recupera o pedido já criado.

## Socket.IO

Eventos de domínio usam o envelope `{ id, type, resource, version, occurredAt, userId, payload }`.

| Evento | Efeito |
| --- | --- |
| `nft.updated` | Atualiza preço e edições no catálogo, detalhe, destaques e favoritos. Se o NFT está no carrinho, invalida o carrinho e marca a cotação como obsoleta. |
| `order.updated` | Atualiza o pedido do dono. Confirmado invalida carrinho e catálogo. Recusado informa o motivo. |
| `session.identify` | O cliente envia usuário e visitante depois do connect. |
| `realtime.resync` | A partir da segunda conexão da mesma identidade, o cliente invalida as queries. |

Ids já vistos e versões menores que a última aplicada são descartados. `order.updated` de outro `userId` é ignorado. O efeito desconecta o socket e zera a memória de versões ao trocar de sessão.

Enquanto o socket não está `connected`, o pedido pendente é consultado a cada 5 segundos.

## Segurança da simulação

Rotas privadas, validação zod, isolamento por usuário, limpeza de cache e hash de senha cobrem o que um frontend consegue fazer com um backend simulado. O token no `localStorage` não é uma sessão HttpOnly. Qualquer pessoa com acesso ao navegador lê o banco simulado. Isso não é um modelo de segurança de produção.

## UX

Skeletons com shimmer no catálogo, detalhe, carrinho e checkout. Estados vazio, erro e sucesso. Toasts para mutações e eventos. Diálogos Radix prendem o foco. Campos têm label, `aria-invalid` e `aria-describedby`. `prefers-reduced-motion` desliga o shimmer. A navegação mobile usa a barra inferior. Filtros do catálogo ficam na coluna a partir de `lg` e permanecem acessíveis no fluxo estreito.

Links editoriais (Criadores, Aprenda, diário, rodapé) informam que estão fora do escopo. Não simulam sucesso.

## Desvios do Figma

O arquivo está bloqueado para edição e exportação. As cores, a fonte Roboto Mono, o wordmark KURIO e a composição (hero, filtros, grade, diário, rodapé, telas de conta) foram lidos dos frames. Medidas que não puderam ser inspecionadas a 100% foram aproximadas. Os ícones são Lucide, não os vetores exportados do arquivo. As quatro artes foram geradas para esta entrega porque o arquivo não permitiu baixar os assets; elas se repetem no catálogo, como o Figma, que também reutiliza poucas imagens. Perfil e carteiras no mobile seguem o mesmo sistema visual, sem um frame dedicado.

## Performance

O build de produção separa React, TanStack, Axios, o cliente Socket.IO e o grafo do MSW. O chunk `socket` é o grafo do MSW, não o cliente. O cliente fica em `realtime` e os parsers compartilhados em `io-parser`, para o `engine.io-client` só avaliar `WebSocket` depois que o MSW instala o proxy. Sem essa separação o preview abria um socket real para `wss://realtime.kurio.local` e o Lighthouse não ficava ocioso.

O worker só começa depois da primeira pintura, em `requestIdleCallback`. Home e detalhe continuam no grafo inicial. Carrinho, checkout, conta e as demais rotas são chunks separados. A imagem de LCP da home e de `nft_emerald_ape_042` entra no HTML, antes do React, a partir de `emerald-ape-hero.jpg` (800 px, cerca de 70 kB). O arquivo original de 1024 px continua nas cartas e nas miniaturas. O React só posiciona essa imagem sobre o espaço reservado no layout.

Na medição desta máquina (`npx vite build`, Vite 8.4):

| Chunk | Tamanho | Gzip |
| --- | ---: | ---: |
| `index` (home e detalhe) | 88 kB | 28 kB |
| `react` | 210 kB | 66 kB |
| `cn` (Axios e toasts) | 221 kB | 68 kB |
| `data` (TanStack) | 118 kB | 39 kB |
| `socket` (grafo do MSW, depois da pintura) | 384 kB | 151 kB |
| `browser` (MSW) | 93 kB | 25 kB |
| `realtime` (socket.io-client) | 32 kB | 10 kB |
| CSS | 27 kB | 6 kB |

Lighthouse 13.6.0, preview em `http://127.0.0.1:4173`, Chrome do Playwright, três passagens por página e perfil. Mediana:

| Página | Performance | Accessibility | Best Practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Home mobile | 94 | 100 | 100 | 100 |
| Home desktop | 100 | 100 | 100 | 100 |
| Detalhe mobile | 92 | 100 | 100 | 100 |
| Detalhe desktop | 100 | 100 | 100 | 100 |

A home mobile variou 82, 94 e 99. A passagem de 82 teve LCP de 4,1 s; as outras, 2,9 s e 1,2 s. O detalhe mobile ficou em 92, 92 e 91, com CLS 0,035. Os HTML e JSON estão em `reports/lighthouse/`.

Na URL oficial, Lighthouse 13.6.0, três passagens, Chrome do Playwright. Relatórios em `reports/lighthouse/public/`.

| Página | Performance | Accessibility | Best Practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Home mobile | 86 | 100 | 100 | 100 |
| Home desktop | 100 | 100 | 100 | 100 |
| Detalhe mobile | 86 | 100 | 100 | 100 |
| Detalhe desktop | 100 | 100 | 100 | 100 |

Home mobile: 86, 84 e 86. Detalhe mobile: 79, 86 e 90. Desktop: 100 nas três passagens das duas páginas, LCP 0,5 s, TBT 0 ms. CLS 0,001 na home e 0,021 no detalhe. Accessibility, Best Practices e SEO ficaram em 100 em todas as passagens. A meta de Performance (≥ 90) fica cumprida no desktop público e no preview local. No mobile público, a mediana fica 4 pontos abaixo.

A causa é o TBT, não o LCP. Na home pública o LCP ficou em 2,5 s nas três passagens. O TBT foi 460 ms, 530 ms e 460 ms. No detalhe, 740 ms, 470 ms e 330 ms. O preview local variou de 82 a 99 na home mobile sem mudança de código; a passagem de 82 foi limitada pelo LCP (4,1 s), não por este TBT.

A auditoria "JavaScript execution time" da passagem mediana da home (86, TBT 460 ms, `home-mobile-1`) estima 400 ms de TBT recuperáveis. O tempo de CPU, na ordem da tabela:

| Script | CPU total | Avaliação | Tarefas longas |
| --- | ---: | ---: | --- |
| `react-*.js` | 931 ms | 580 ms | 270 ms, 194 ms, 107 ms, 58 ms |
| `browser-*.js` (MSW) | 430 ms | 407 ms | 143 ms |
| Sem URL (`Unattributable`) | 501 ms | 66 ms | 76 ms e 50 ms |
| `cn-*.js` (Axios) | 140 ms | 130 ms | 70 ms, já depois do TTI de 2,7 s |

O mesmo desenho aparece nas seis passagens mobile: a tarefa mais longa é sempre `react-*.js` (99–383 ms). O chunk `browser` do MSW é o próximo script nomeado (tarefas de 51–156 ms). O chunk `socket` (384 kB no build, 151 kB gzip, 86 kB transferidos) baixa entre cerca de 0,5 s e 0,8 s, junto com o `browser`, e não entra na tabela de execução nem na lista de tarefas longas. A hipótese de que o grafo do MSW sozinho explica o TBT não se confirma. O que o Lighthouse cobra do mock é a avaliação do `browser`, no fim da janela entre o FCP (~0,8 s) e o TTI (~2,6–2,9 s). A maior parte do bloqueio é a avaliação do React, com a CPU em 4× e os scripts chegando pela rede simulada em Slow 4G. No preview local esses mesmos scripts estão no disco, a avaliação cabe em tarefas mais curtas e o TBT sai da janela que define a nota.

Esse custo permanece porque o build de demonstração precisa do MSW e do Socket.IO no cliente. Adiar mais o `worker.start`, ou ceder a thread com `scheduler.yield()` entre etapas do mock, tiraria a tarefa do `browser` (cerca de 90 ms dos 460 ms de TBT nessa passagem). As tarefas do React continuariam. A inicialização não foi repartida: o ganho estimado não cobre os 4 pontos, e uma nova medição pública pode cruzar 90 ou repetir 86 sem mudança de código, como o preview local já fez.

## Testes

Playwright cobre os fluxos do enunciado em Chromium: catálogo com URL e histórico, detalhe e 404, conta, expiração de sessão, troca de usuário, favorito com falha e rollback, carrinho (quantidade, remoção, cupom inválido, expirado e persistência no login), compra confirmada, pagamento recusado, timeout com a mesma chave de idempotência, perfil, senha, avatar, carteira, Socket.IO (preço, duplicata, evento antigo e reconexão), teclado no diálogo de busca, falha do catálogo com nova tentativa e ausência de overflow em 768 px. As baselines de início, detalhe, carrinho e pagamento ficam em `e2e/snapshots/visual`. A suíte completa desta rodada teve 43 testes aprovados e 2 falhas visuais, em início e detalhe: a diferença era o enquadramento da imagem de LCP e a altura das abas de 24 px, com o layout conferido nas capturas. Essas duas baselines foram atualizadas. Carrinho e pagamento passaram sem troca de baseline. A repetição do projeto visual aprovou as quatro telas. O código está em https://github.com/thiagokuster/frontend-challenge. A URL oficial é o alias https://nft-marketplace-pied-rho.vercel.app. O host `nft-marketplace-af9igdrsz-thiagokuster027-8017.vercel.app` é só o deploy que criou esse alias. Os primitivos de interface seguem o estilo shadcn/ui; `components.json` aponta o CLI para `src/shared/ui` e `src/styles/globals.css`.
