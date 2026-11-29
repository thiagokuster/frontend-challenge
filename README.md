# Kurio — Marketplace de NFTs

Aplicação do desafio frontend da Jungle Gaming: catálogo, detalhe, favoritos, carrinho, checkout simulado, conta e carteiras. A interface segue o Figma **Kurio** (arquivo bloqueado para exportação; ver desvios em `ARCHITECTURE.md`). REST e Socket.IO são simulados no navegador com MSW, inclusive no build de produção.

## Stack

React, TypeScript, Vite, TanStack Router, TanStack Query, Axios, Socket.IO, Tailwind CSS, primitivos no estilo shadcn/ui (Radix), MSW, `@mswjs/socket.io-binding`, Playwright e Lighthouse.

## Requisitos

- Node.js 22 ou superior
- npm 10 ou superior

## Instalação e execução

```bash
npm install
npx playwright install chromium
npm run dev
```

Abra `http://localhost:5173`.

```bash
npm run build
npm run preview
```

## Variáveis de ambiente

Copie `.env.example` para `.env`. Os padrões já funcionam.

| Variável | Padrão | Função |
| --- | --- | --- |
| `VITE_API_URL` | `/api` | Base REST interceptada pelo MSW |
| `VITE_SOCKET_URL` | `wss://realtime.kurio.local` | Host fictício do Socket.IO |
| `VITE_ENABLE_MOCKS` | `true` | Liga o backend simulado |
| `VITE_DEFAULT_SCENARIO` | `default` | Cenário inicial |

## Credenciais fictícias

| Conta | E-mail | Senha |
| --- | --- | --- |
| Ana Sato (carteiras e favoritos) | `ana@kurio.test` | `Kurio@2026` |
| Bruno Lima (sem carteiras) | `bruno@kurio.test` | `Kurio@2026` |

Cupons: `KURIO10` (10%), `LANCAMENTO5` (5%), `EXPIRADO20` (expirado). Qualquer outro código é inválido.

As senhas existem só no seed para serem hasheadas com SHA-256. O banco simulado não guarda a senha em claro.

## Cenários e reset

- `?reset=1` apaga o banco simulado e a sessão e recria o cenário conhecido.
- `?scenario=nome` seleciona o cenário e persiste em `localStorage`.
- O painel **Cenários**, no canto inferior esquerdo, faz o mesmo e dispara eventos de tempo real.
- `window.__kurio` expõe `reset`, `setScenario`, `bumpPrice`, `emitDuplicate`, `emitStale`, `disconnect` e `getState`.

| Situação | Como reproduzir |
| --- | --- |
| Rede lenta | `/?scenario=slow-network` |
| Erro 503 nas duas primeiras leituras do catálogo | `/?scenario=server-error` |
| Sem conexão | `/?scenario=offline` |
| Sessão expira em 20 segundos | `/?scenario=session-expired` |
| Respostas fora de ordem | `/?scenario=out-of-order` |
| Catálogo vazio | `/?scenario=empty-catalog` |
| 403 em operações autenticadas | `/?scenario=unauthorized` |
| Pagamento recusado | `/?scenario=payment-declined` |
| Timeout do pedido com a mesma chave | `/?scenario=order-timeout` |
| Preço muda na cotação | `/?scenario=price-change` |
| Edição esgota na cotação | `/?scenario=sold-out` |
| Carteira recusada | `/?scenario=wallet-rejected` |
| Preço em tempo real | Com item no carrinho, botão "Preço +10%" do painel |

## Comandos

| Comando | Função |
| --- | --- |
| `npm run dev` | Desenvolvimento com mocks |
| `npm run build` | Verificação de tipos e build |
| `npm run preview` | Servir o build |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | Oxlint em `src` |
| `npm run test:e2e` | Playwright em desktop 1440, mobile 390, tablet 768 e regressão visual |
| `npm run test:e2e:report` | Abre o relatório HTML |
| `npm run lighthouse` | Três passagens Lighthouse por página e perfil. Usa o Chrome instalado ou `CHROME_PATH`. A base padrão é `http://127.0.0.1:4173`; `LH_BASE` aponta para outra origem. O script também procura Chrome no macOS e no Linux e encerra o processo com `taskkill` (Windows) ou `process.kill` (Unix); as medições deste repositório rodaram só no Windows |

## Testes

Os specs estão em `e2e/`. Cada teste começa isolado, em geral com `?reset=1`. Os projetos cobrem desktop 1440, mobile 390 e um recorte de tablet 768. Há regressão visual de início, detalhe, carrinho e pagamento. A suíte completa tem 47 testes: 21 desktop, 21 mobile, 1 tablet e 4 visuais. O relatório HTML fica em `reports/playwright` e os traces das falhas em `test-results`.

O Lighthouse 13.6.0 mediu o preview de produção em `http://127.0.0.1:4173`, com o Chrome do Playwright e a simulação padrão (mobile em Slow 4G e CPU 4×; desktop no preset desktop). Cada página teve três passagens. A mediana é o valor do meio. Relatórios HTML e JSON em `reports/lighthouse/`, resumo em `reports/lighthouse/summary.json`.

| Página | Performance | Accessibility | Best Practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Home mobile | 94 | 100 | 100 | 100 |
| Home desktop | 100 | 100 | 100 | 100 |
| Detalhe mobile | 92 | 100 | 100 | 100 |
| Detalhe desktop | 100 | 100 | 100 | 100 |

As três medições de performance da home mobile foram 82, 94 e 99 (LCP 4,1 s, 2,9 s e 1,2 s). A passagem de 82 ficou limitada pelo LCP; a mediana permanece 94. No detalhe mobile as três foram 92, 92 e 91. Essa medição foi feita no preview local.

A mesma simulação, em três passagens, na URL pública. Relatórios em `reports/lighthouse/public/`.

| Página | Performance | Accessibility | Best Practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Home mobile | 99 | 100 | 100 | 100 |
| Home desktop | 100 | 100 | 100 | 100 |
| Detalhe mobile | 99 | 100 | 100 | 100 |
| Detalhe desktop | 100 | 100 | 100 | 100 |

Home mobile pública: 99, 99 e 99, com LCP de 1,4 s, 1,7 s e 1,7 s e TBT de 110 ms, 100 ms e 90 ms. Detalhe mobile público: 99, 96 e 100 (mediana 99), com LCP de 1,2 s, 2,3 s e 1,7 s, CLS 0,035 e TBT de 100 ms, 150 ms e 60 ms. Desktop público ficou em 100 nas três passagens das duas páginas, com LCP de 0,5 s e TBT de 0 ms. O mobile público saiu de 86 para 99 depois de repartir o boot (React, MSW REST, Socket.IO e painel de cenários em tarefas separadas). Detalhes em `ARCHITECTURE.md`.

Para repetir o preview local:

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
npm run lighthouse
```

Para repetir na URL pública, sem sobrescrever `reports/lighthouse/summary.json`. `LH_ONLY` escolhe as páginas; uma rodada parcial entra em `reports/lighthouse/public/summary-public.json` junto com as que já estavam lá.

```powershell
$env:LH_BASE = "https://nft-marketplace-pied-rho.vercel.app"
$env:LH_ONLY = "home-mobile,home-desktop,detail-mobile,detail-desktop"
npm run lighthouse
```

## Deploy

`vercel.json` reescreve rotas sem arquivo estático para `index.html` e deixa de fora `robots.txt`, `assets/`, `images/` e `mockServiceWorker.js`. Refresh e acesso direto funcionam. O mock sobe no cliente; não há backend privado.

Repositório: https://github.com/thiagokuster/frontend-challenge

URL oficial: https://nft-marketplace-pied-rho.vercel.app

Esse alias é o endereço estável do projeto. Um host no formato `nft-marketplace-af9igdrsz-thiagokuster027-8017.vercel.app` aponta para um deploy específico e muda a cada publicação. A conta é `thiagokuster027-8017`, projeto `nft-marketplace`.

Conferido nesse alias, em um contexto limpo equivalente à primeira visita: o catálogo chega a "NFTs encontrados", `mockServiceWorker.js` fica ativo e controlando a página, e `realtime-status` chega a `Tempo real: connected`. `/nfts/nft_emerald_ape_042` abre direto e continua depois do refresh. `/cart` mostra o carrinho vazio, `/login` o formulário, e `/rota-inexistente` o título "Página não encontrada". O fluxo com `ana@kurio.test` / `Kurio@2026` comprou, pagou e abriu o recibo "Recibo da compra" (`PEDIDO CONFIRMADO`) em `/orders/ord_1e096784`, com o socket conectado.

## Limitações

O backend é uma simulação no navegador. Dados ficam no `localStorage` da origem. Socket.IO passa só por WebSocket, no namespace padrão, sem acknowledgements. Isso não substitui segurança de um backend real. Detalhes em `ARCHITECTURE.md`.
