import { expect, test, type Page } from '@playwright/test'

async function settle(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
}

async function freeze(page: Page) {
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; } [data-sonner-toaster] { display: none !important; }' })
  await page.evaluate(async () => {
    await document.fonts.ready
  })
}

test('início @visual', async ({ page }) => {
  await settle(page)
  await page.goto('/?reset=1')
  await expect(page.getByText('36 NFTs encontrados')).toBeVisible()
  await freeze(page)
  await expect(page.locator('main')).toHaveScreenshot('home.png')
})

test('detalhe @visual', async ({ page }) => {
  await settle(page)
  await page.goto('/?reset=1')
  await page.goto('/nfts/nft_emerald_ape_042')
  await expect(page.getByRole('heading', { name: 'Emerald Ape #042' })).toBeVisible()
  await freeze(page)
  await expect(page.locator('main')).toHaveScreenshot('detail.png')
})

test('carrinho @visual', async ({ page }) => {
  await settle(page)
  await page.goto('/?reset=1')
  await page.goto('/nfts/nft_emerald_ape_042')
  await page.getByRole('button', { name: 'COMPRAR', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Carrinho', exact: true })).toBeVisible()
  await freeze(page)
  await expect(page.locator('main')).toHaveScreenshot('cart.png')
})

test('pagamento @visual', async ({ page }) => {
  await settle(page)
  await page.goto('/?reset=1')
  await page.goto('/nfts/nft_emerald_ape_042')
  await page.getByRole('button', { name: 'COMPRAR', exact: true }).click()
  await page.getByRole('link', { name: 'Conectar e finalizar' }).click()
  await page.getByLabel('E-mail').fill('ana@kurio.test')
  await page.getByLabel('Senha').fill('Kurio@2026')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Pagamento' })).toBeVisible()
  await expect(page.getByRole('radio', { name: /MetaMask/ })).toBeVisible()
  await freeze(page)
  await expect(page.locator('main')).toHaveScreenshot('checkout.png')
})
