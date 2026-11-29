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

O quadro exportado (`Frontend Challenge.png`, 8000×7453) e seis SVGs (busca, usuário, sacola, seta, fechar e mensagem) foram lidos do zip. Busca, usuário, sacola, seta, fechar e mensagem usam esses paths em `src/shared/ui/icons.tsx`. As cores `#F5F1EB`, `#D28A4C`, `#B39463` e `#CFB28C` são `foreground`, `primary`, `secondary` e `text-secondary` no tema. Coração, casa, escudo, sino e pessoas continuam no Lucide porque o zip não traz esses vetores. Busca, favoritos e o selo RARO existem porque o enunciado pede busca e lista de interesse; o quadro do catálogo não mostra o campo de busca nem o coração. As quatro artes foram geradas para esta entrega: o zip não inclui os arquivos de imagem, e o quadro também reutiliza poucas fotos. O pagamento mostra o perfil do colecionador e cartões de carteira com os nomes MetaMask, WalletConnect e Coinbase sobre as carteiras simuladas da conta. O carrinho é tabela, com "Conectar e finalizar" e "Colecionadores também viram". O detalhe tem miniaturas na coluna, breadcrumb, estrelas, "Sobre este NFT" e compartilhar.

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

Na URL oficial, Lighthouse 13.6.0, três passagens em 29 de novembro de 2026, com o Chrome instalado na máquina. Relatórios em `reports/lighthouse/public/`.

| Página | Performance | Accessibility | Best Practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Home mobile | 99 | 100 | 100 | 100 |
| Home desktop | 100 | 100 | 100 | 100 |
| Detalhe mobile | 95 | 100 | 100 | 100 |
| Detalhe desktop | 100 | 100 | 100 | 100 |

Home mobile: 83, 99 e 99 (mediana 99). LCP 1,5 s, 1,4 s e 1,7 s. TBT 670 ms, 140 ms e 110 ms. A passagem de 83 ficou limitada pelo TBT. Detalhe mobile: 95, 97 e 93 (mediana 95). LCP 2,3 s, 1,7 s e 2,3 s. TBT 190 ms, 180 ms e 250 ms. CLS 0,055. Home desktop: 100 nas três passagens, LCP 0,4 s, CLS 0,017, TBT 0 ms. Detalhe desktop: 100, 99 e 100 (mediana 100), LCP 0,4 s, TBT 60 ms, 110 ms e 0 ms, CLS 0,025. Accessibility, Best Practices e SEO ficaram em 100 em todas as passagens.

A medição pública anterior ficou em 92 no mobile da home (91, 92 e 94; TBT 270–370 ms) e 95 no detalhe mobile. Antes do boot repartido, a mediana era 86, com TBT de 460–530 ms. A causa daquele TBT era um único turno de avaliação: `react-dom`, o grafo REST do MSW, o binding Socket.IO e o painel de cenários. O boot cede a thread (`scheduler.yield()` ou `setTimeout(0)`) entre essas etapas: o React entra por `import()`, o worker sobe só com handlers HTTP, os handlers de socket entram com `worker.use()`, e o painel de cenários espera o idle. Axios e Sonner saíram do chunk compartilhado. Nesta re-medição, já com o catálogo e as edições no ar, a mediana da home mobile voltou a 99; uma das três passagens ficou em 83 por TBT de 670 ms. A meta ≥ 90 segue cumprida na mediana.

## Testes

Playwright cobre os fluxos do enunciado em Chromium: catálogo com URL e histórico, detalhe e 404, conta, expiração de sessão, troca de usuário, favorito com falha e rollback, carrinho (quantidade, remoção, cupom inválido, expirado e persistência no login), compra confirmada, pagamento recusado, timeout com a mesma chave de idempotência, perfil, senha, avatar, carteira, Socket.IO (preço, duplicata, evento antigo, reconexão e cotação obsoleta com `/checkout` aberto direto), teclado no diálogo de busca, falha do catálogo com nova tentativa e ausência de overflow em 768 px. As baselines de início, detalhe, carrinho e pagamento ficam em `e2e/snapshots/visual`. `npx playwright test --list` lista 51 testes: 23 desktop, 23 mobile, 1 tablet e 4 visuais. `npm run test:e2e` no estado final aprovou os 51 em 29 de novembro de 2026. O código está em https://github.com/thiagokuster/frontend-challenge. A URL oficial é o alias https://nft-marketplace-pied-rho.vercel.app. O host `nft-marketplace-af9igdrsz-thiagokuster027-8017.vercel.app` é só o deploy que criou esse alias. Os primitivos de interface seguem o estilo shadcn/ui; `components.json` aponta o CLI para `src/shared/ui` e `src/styles/globals.css`.
