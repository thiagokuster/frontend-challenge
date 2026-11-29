import { expect, test, type Page } from '@playwright/test'

async function login(page: Page, email = 'ana@kurio.test') {
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill('Kurio@2026')
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 }),
    page.getByRole('button', { name: 'Entrar' }).click(),
  ])
}

async function buy(page: Page) {
  await page.getByRole('button', { name: 'COMPRAR', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Carrinho', exact: true })).toBeVisible()
}

test('sessão expira e guarda o retorno ao checkout', async ({ page }) => {
  await page.clock.install()
  await page.goto('/login?redirect=/checkout&reset=1&scenario=session-expired')
  await login(page)
  await expect(page).toHaveURL(/\/checkout/)
  await page.clock.fastForward(25_000)
  await expect(page.getByText('Sua sessão expirou. Entre novamente para continuar.')).toBeVisible()
  await expect(page).toHaveURL(/\/login/)
  await expect(page).toHaveURL(/redirect=.*checkout/)
})

test('troca de usuário não mostra favoritos da conta anterior', async ({ page }) => {
  await page.goto('/login?redirect=/favorites&reset=1')
  await login(page)
  await expect(page.getByRole('link', { name: 'Emerald Ape #042', exact: true })).toBeVisible()
  await page.goto('/account/profile')
  await page.getByRole('button', { name: 'Sair' }).click()
  await page.goto('/login?redirect=/favorites')
  await login(page, 'bruno@kurio.test')
  await expect(page.getByRole('heading', { name: 'Nenhum favorito ainda' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Emerald Ape #042', exact: true })).toHaveCount(0)
})

test('favorito com falha restaura o estado anterior', async ({ page }) => {
  await page.goto('/login?redirect=/&reset=1')
  await login(page)
  await expect(page.getByRole('button', { name: 'Remover Emerald Ape #042 dos favoritos' })).toBeVisible()
  await page.evaluate(() => localStorage.setItem('kurio.scenario', 'unauthorized'))
  await page.getByRole('button', { name: 'Remover Emerald Ape #042 dos favoritos' }).click()
  await expect(page.getByText('Esta conta não tem permissão para a operação.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remover Emerald Ape #042 dos favoritos' })).toBeVisible()
})

test('carrinho altera quantidade, remove item e recusa cupom expirado', async ({ page }) => {
  await page.goto('/?reset=1')
  await page.goto('/nfts/nft_sage_nomad_009')
  await page.getByRole('button', { name: '1/10', exact: true }).click()
  await buy(page)
  const row = page.getByRole('listitem').filter({ hasText: 'Sage Nomad #009' })
  const quantity = row.locator('[aria-live="polite"]')
  const patch = () => page.waitForResponse((response) => response.url().includes('/cart/items/') && response.request().method() === 'PATCH' && response.ok())
  await Promise.all([patch(), page.getByRole('button', { name: 'Aumentar Sage Nomad #009' }).click()])
  await expect(quantity).toHaveText('2')
  await Promise.all([patch(), page.getByRole('button', { name: 'Aumentar Sage Nomad #009' }).click()])
  await expect(quantity).toHaveText('3')
  await page.reload()
  await expect(quantity).toHaveText('3')
  await page.getByLabel('Cupom').fill('EXPIRADO20')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByText('Este cupom expirou.')).toBeVisible()
  await page.getByRole('button', { name: 'Remover' }).click()
  await expect(page.getByRole('heading', { name: 'Seu carrinho está vazio' })).toBeVisible()
})

test('carrinho do visitante permanece depois do login', async ({ page }) => {
  await page.goto('/?reset=1')
  await page.goto('/nfts/nft_violet_nomad_314')
  await buy(page)
  await page.goto('/login?redirect=/cart')
  await login(page)
  await expect(page.getByRole('heading', { name: 'Violet Nomad #314' })).toBeVisible()
})

test('timeout do pedido recupera a mesma compra e o clique repetido fica bloqueado', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/?reset=1&scenario=order-timeout')
  await page.goto('/nfts/nft_golden_beat_207')
  await buy(page)
  await page.getByRole('link', { name: 'Ir para pagamento' }).click()
  await login(page)
  await page.getByRole('button', { name: 'Conectar carteira' }).click()
  await expect(page.getByText(/Conectada em/)).toBeVisible()
  await page.getByRole('button', { name: 'Revisar pedido' }).click()
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByRole('button', { name: 'Enviando…' })).toBeDisabled()
  await expect(page.getByText('A simulação não respondeu a tempo. A tentativa pode ser reenviada com segurança.')).toBeVisible({ timeout: 20_000 })
  await page.evaluate(() => (window as Window & { __kurio?: { disconnect: () => void } }).__kurio?.disconnect())
  await expect(page.getByTestId('realtime-status')).not.toHaveText(/connected/)
  await expect(page.getByTestId('realtime-status')).toHaveText(/connected/, { timeout: 15_000 })
  await page.getByRole('button', { name: 'Reenviar pedido' }).click()
  await expect(page.getByTestId('order-status')).toHaveText('PEDIDO CONFIRMADO', { timeout: 20_000 })
  const receipt = await page.getByText(/^Pedido ord_/).textContent()
  await page.reload()
  await expect(page.getByText(receipt ?? '')).toBeVisible()
  await expect(page.getByTestId('order-status')).toHaveText('PEDIDO CONFIRMADO')
})

test('perfil valida senha, troca a senha e envia avatar', async ({ page }) => {
  await page.goto('/login?redirect=/account/profile&reset=1')
  await login(page)
  await page.getByRole('button', { name: 'Atualizar senha' }).click()
  await expect(page.getByText('Informe a senha atual.')).toBeVisible()
  await page.getByLabel('Senha atual').fill('Kurio@2026')
  await page.getByRole('textbox', { name: 'Nova senha', exact: true }).fill('Kurio@2027')
  await page.getByLabel('Confirmar nova senha').fill('Kurio@2027')
  await page.getByRole('button', { name: 'Atualizar senha' }).click()
  await expect(page.getByText('Senha alterada.')).toBeVisible()
  await page.locator('input[type="file"]').setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
  })
  await expect(page.getByText('Avatar atualizado.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('img', { name: 'Avatar de Ana Sato' })).toBeVisible()
  await page.getByRole('button', { name: 'Sair' }).click()
  await page.goto('/login?redirect=/account/profile')
  await page.getByLabel('E-mail').fill('ana@kurio.test')
  await page.getByLabel('Senha').fill('Kurio@2026')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible()
  await page.getByLabel('Senha').fill('Kurio@2027')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Perfil', exact: true })).toBeVisible()
})

test('teclado abre a busca e o diálogo prende o foco', async ({ page }) => {
  await page.goto('/?reset=1')
  await page.getByRole('button', { name: 'Buscar NFTs' }).focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Buscar coleções' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: 'Termo da busca' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Buscar' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('falha do catálogo oferece nova tentativa', async ({ page }) => {
  await page.goto('/?reset=1&scenario=server-error')
  await expect(page.getByRole('heading', { name: 'Não foi possível carregar o catálogo' })).toBeVisible()
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByText('36 NFTs encontrados')).toBeVisible()
})

test('tablet não cria overflow nas telas principais @tablet', async ({ page }) => {
  for (const path of ['/?reset=1', '/nfts/nft_emerald_ape_042', '/cart', '/login']) {
    await page.goto(path)
    await expect(page.locator('main')).toBeVisible()
    await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true)
  }
})
