import { expect, test, type Page } from '@playwright/test'

async function reset(page: Page, scenario = 'default') {
  await page.goto(`/?reset=1&scenario=${scenario}`)
  await expect(page.getByRole('heading', { name: /SEJA DONO DO FUTURO/i })).toBeVisible()
  await expect(page.getByText('36 NFTs encontrados')).toBeVisible()
}

async function login(page: Page, email = 'ana@kurio.test') {
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill('Kurio@2026')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

async function buy(page: Page) {
  await page.getByRole('button', { name: 'COMPRAR', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Carrinho', exact: true })).toBeVisible()
}

test('mercado leva ao catálogo mesmo quando a âncora já está na URL', async ({ page }) => {
  const catalogTop = () => page.locator('#catalog').evaluate((el) => el.getBoundingClientRect().top)
  await reset(page)
  const mercado = page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Mercado' })
  await mercado.click()
  await expect(page).toHaveURL(/#catalog/)
  await expect.poll(catalogTop).toBeLessThan(120)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(catalogTop).toBeGreaterThan(400)
  await mercado.click()
  await expect.poll(catalogTop).toBeLessThan(120)

  await page.goto('/nfts/nft_emerald_ape_042')
  await expect(page.getByRole('heading', { name: 'Emerald Ape #042' })).toBeVisible()
  await mercado.click()
  await expect(page).toHaveURL(/#catalog/)
  await expect.poll(catalogTop).toBeLessThan(120)
})

test('busca, filtro, ordenação, paginação e histórico', async ({ page }) => {
  await reset(page)
  await page.getByLabel('Ordenar por').selectOption('price-asc')
  await expect(page).toHaveURL(/sort=price-asc/)
  await page.getByRole('button', { name: 'Página 2' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect.poll(() => page.locator('#catalog').evaluate((element) => element.getBoundingClientRect().top)).toBeLessThan(140)
  await expect(page.getByRole('heading', { name: /SEJA DONO DO FUTURO/i })).not.toBeInViewport()
  await page.goBack()
  await expect(page).not.toHaveURL(/page=2/)
  await page.getByLabel('Buscar no catálogo').fill('emerald')
  await expect(page).toHaveURL(/q=emerald/)
  await expect(page.getByRole('link', { name: 'Emerald Ape #042', exact: true })).toBeVisible()
  await page.getByRole('checkbox', { name: /Música/ }).check()
  await expect(page).toHaveURL(/musica/)
  await expect(page.getByText('1 NFT encontrado')).toBeVisible()
})

test('detalhe direto e NFT inexistente', async ({ page }) => {
  await page.goto('/?reset=1')
  await page.goto('/nfts/nft_emerald_ape_042')
  await expect(page.getByRole('heading', { name: 'Emerald Ape #042' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Diminuir quantidade' })).toBeDisabled()
  await page.getByRole('button', { name: 'Edição 1/10' }).click()
  await expect(page.locator('[data-edition="1/10"]')).toBeVisible()
  await page.goto('/nfts/nao-existe')
  await expect(page.getByRole('heading', { name: 'NFT não encontrado' })).toBeVisible()
})

test('cadastro em conflito, login, logout e sessão', async ({ page }) => {
  await page.goto('/register?redirect=/&reset=1')
  await page.getByLabel('Nome').fill('Ana Clone')
  await page.getByLabel('Usuário').fill('anasato')
  await page.getByLabel('E-mail').fill('ana@kurio.test')
  await page.getByLabel('Senha', { exact: true }).fill('Kurio@2026')
  await page.getByLabel('Confirmar senha').fill('Kurio@2026')
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  await expect(page.getByText('E-mail já cadastrado.')).toBeVisible()

  await page.goto('/login?redirect=/account/profile')
  await login(page)
  await expect(page.getByRole('heading', { name: 'Perfil', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('link', { name: 'Entrar' })).toBeVisible()
})

test('cadastro com e-mail único entra na conta', async ({ page }) => {
  const stamp = Date.now().toString(36)
  await page.goto('/register?redirect=/account/profile&reset=1')
  await page.getByLabel('Nome').fill('Nova Colecionadora')
  await page.getByLabel('Usuário').fill(`nova${stamp}`)
  await page.getByLabel('E-mail').fill(`nova.${stamp}@kurio.test`)
  await page.getByLabel('Senha', { exact: true }).fill('Kurio@2026')
  await page.getByLabel('Confirmar senha').fill('Kurio@2026')
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  await expect(page).toHaveURL(/\/account\/profile/)
  await expect(page.getByRole('heading', { name: 'Perfil', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Nome', exact: true })).toHaveValue('Nova Colecionadora')
  await expect(page.locator('#profile-email')).toHaveValue(`nova.${stamp}@kurio.test`)
  await expect(page.getByRole('link', { name: 'Perfil' })).toBeVisible()
})

test('favorito exige login e persiste', async ({ page }) => {
  await reset(page)
  await page.getByRole('button', { name: 'Favoritar Emerald Ape #042' }).click()
  await expect(page).toHaveURL(/\/login/)
  await login(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Remover Emerald Ape #042 dos favoritos' })).toBeVisible()
  await page.getByRole('button', { name: 'Favoritar Cosmic Bloom #118' }).click()
  await page.getByRole('link', { name: 'Favoritos' }).click()
  await expect(page.getByRole('link', { name: 'Cosmic Bloom #118', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Cosmic Bloom #118', exact: true })).toBeVisible()
})

test('carrinho, cupom inválido e cupom válido', async ({ page }) => {
  await page.goto('/?reset=1')
  await page.goto('/nfts/nft_sage_nomad_009')
  await buy(page)
  await page.getByLabel('Cupom').fill('XYZ')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByText('Cupom inválido.')).toBeVisible()
  await page.getByLabel('Cupom').fill('KURIO10')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByText('KURIO10 (10%)')).toBeVisible()
  await page.reload()
  await expect(page.getByText('KURIO10 (10%)')).toBeVisible()
})

test('compra confirmada até o recibo', async ({ page }) => {
  await page.goto('/?reset=1')
  await page.goto('/nfts/nft_emerald_ape_042')
  await buy(page)
  await page.getByRole('link', { name: 'Conectar e finalizar' }).click()
  await login(page)
  await expect(page.getByRole('heading', { name: 'Pagamento' })).toBeVisible()
  await page.getByRole('button', { name: 'Conectar carteira' }).click()
  await expect(page.getByText(/Conectada em/)).toBeVisible()
  await page.getByRole('button', { name: 'Revisar pedido' }).click()
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByTestId('order-status')).toHaveText(/CONFIRMADO|AGUARDANDO/)
  await expect(page.getByTestId('order-status')).toHaveText('PEDIDO CONFIRMADO', { timeout: 15_000 })
  await expect(page.getByText(/0x/).first()).toBeVisible()
})

test('pagamento recusado preserva o carrinho', async ({ page }) => {
  await page.goto('/?reset=1&scenario=payment-declined')
  await page.goto('/nfts/nft_violet_nomad_314')
  await buy(page)
  await page.getByRole('link', { name: 'Conectar e finalizar' }).click()
  await login(page, 'bruno@kurio.test')
  await page.goto('/account/wallets')
  await page.getByLabel('Endereço').first().fill('0x1111111111111111111111111111111111111111')
  await page.getByRole('button', { name: 'Salvar carteira' }).first().click()
  await expect(page.getByText('Carteira principal salva.')).toBeVisible()
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Conectar carteira' }).click()
  await expect(page.getByText(/Conectada em/)).toBeVisible()
  await page.getByRole('button', { name: 'Revisar pedido' }).click()
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByTestId('order-status')).toHaveText('PAGAMENTO RECUSADO', { timeout: 15_000 })
  await page.goto('/cart')
  await expect(page.getByRole('heading', { name: 'Violet Nomad #314' })).toBeVisible()
})

test('perfil rejeita e-mail inválido e carteira inválida', async ({ page }) => {
  await page.goto('/login?redirect=/account/profile&reset=1')
  await login(page)
  const email = page.locator('#profile-email')
  await expect(email).toHaveValue('ana@kurio.test')
  await email.fill('nao-e-email')
  await expect(email).toHaveValue('nao-e-email')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Informe um e-mail válido.')).toBeVisible()
  await page.goto('/account/wallets')
  await page.getByLabel('Endereço').first().fill('carteira-invalida')
  await page.getByRole('button', { name: 'Salvar carteira' }).first().click()
  await expect(page.getByText(/40 caracteres/)).toBeVisible()
})

test('evento de preço deixa a cotação obsoleta', async ({ page }) => {
  await page.goto('/?reset=1')
  await page.goto('/nfts/nft_golden_beat_207')
  await buy(page)
  await page.getByRole('link', { name: 'Conectar e finalizar' }).click()
  await login(page)
  await expect(page.getByTestId('realtime-status')).toHaveText(/connected/)
  await page.getByRole('button', { name: 'Cenários' }).click()
  await page.getByRole('button', { name: 'Preço +10%' }).click()
  await expect(page.getByText('A cotação mudou')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Revisar pedido' })).toBeDisabled()
})

test('evento de preço com checkout aberto direto deixa a cotação obsoleta', async ({ page }) => {
  await reset(page)
  await page.goto('/nfts/nft_golden_beat_207')
  await buy(page)
  await page.getByRole('link', { name: 'Conectar e finalizar' }).click()
  await login(page)
  await expect(page.getByRole('heading', { name: 'Pagamento' })).toBeVisible()
  await page.addInitScript(() => {
    const open = XMLHttpRequest.prototype.open
    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      Object.assign(this, {
        __holdCart: String(method).toUpperCase() === 'GET' && /\/api\/cart\/?$/.test(String(url).split('?')[0]),
      })
      return open.call(this, method, url, ...rest)
    }
    const send = XMLHttpRequest.prototype.send
    XMLHttpRequest.prototype.send = function (...args) {
      if ('__holdCart' in this && this.__holdCart) return
      return send.apply(this, args)
    }
  })
  await page.goto('/checkout')
  await expect(page.getByRole('heading', { name: 'Pagamento' })).toBeVisible()
  await expect(page.getByTestId('quote-summary')).toBeVisible()
  await expect(page.getByTestId('realtime-status')).toHaveText(/connected/, { timeout: 15_000 })
  const before = (await page.getByTestId('quote-summary').locator('dd').last().textContent())?.trim()
  await page.getByRole('button', { name: 'Cenários' }).click()
  await page.getByRole('button', { name: 'Preço +10%' }).click()
  await expect(page.getByText('A cotação mudou')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Revisar pedido' })).toBeDisabled()
  await page.getByRole('button', { name: 'Atualizar cotação' }).click()
  await expect(page.getByText('A cotação mudou')).toBeHidden()
  const after = (await page.getByTestId('quote-summary').locator('dd').last().textContent())?.trim()
  expect(after).not.toBe(before)
})

test('evento duplicado não regride e evento antigo é ignorado', async ({ page }) => {
  await page.goto('/?reset=1')
  await expect(page.getByTestId('realtime-status')).toHaveText(/connected/, { timeout: 15_000 })
  const card = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Emerald Ape #042', exact: true }) })
  const before = (await card.innerText()).replace(/\s+/g, ' ').trim()
  await page.getByRole('button', { name: 'Cenários' }).click()
  await page.getByRole('button', { name: 'Evento duplicado' }).click()
  await page.getByRole('button', { name: 'Evento antigo' }).click()
  await expect(page.getByText('0,01 ETH')).toHaveCount(0)
  await expect.poll(async () => (await card.innerText()).replace(/\s+/g, ' ').trim()).toBe(before)
})

test('skeleton aparece com rede lenta', async ({ page }) => {
  await page.goto('/?reset=1&scenario=slow-network')
  await expect(page.getByText('Carregando catálogo')).toBeVisible()
  await expect(page.getByText('36 NFTs encontrados')).toBeVisible({ timeout: 15_000 })
})
