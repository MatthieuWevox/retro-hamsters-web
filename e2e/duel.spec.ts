import { test, expect, chromium, type Page } from '@playwright/test'
import { executablePath } from '../playwright.config'

const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
async function shot(page: Page, name: string) {
  if (process.env.CAPTURES) {
    await page.evaluate(() => document.fonts.ready)
    await page.mouse.move(1, 1)
    await page.screenshot({ path: process.env.CAPTURES + '/' + name + '.png' })
  }
}
test('Deux navigateurs jouent chacun leur tour et voient le même vainqueur', async ({
  page: a,
  baseURL,
}) => {
  const browser = await chromium.launch({ executablePath })
  const b = await browser.newPage({ baseURL, viewport: { width: 1280, height: 720 } })
  const errors: string[] = []
  try {
    for (const p of [a, b]) {
      p.on('pageerror', (error) => errors.push(error.name + ': ' + error.message))
      await p.goto('/')
    }
    await a.getByRole('button', { name: 'Créer une partie' }).waitFor()
    await shot(a, 'accueil')
    await click(a, 'Créer une partie')
    await shot(a, 'creation')
    await a.getByLabel('Ton pseudo').fill('Léa')
    await a.getByRole('dialog').getByRole('button', { name: 'Créer une partie' }).click()
    await click(a, 'Afficher')
    const password = await a.getByTestId('password').innerText()
    const gameId = await a.getByTestId('game-id').innerText()
    await click(a, 'Masquer')
    await click(b, 'Rejoindre')
    await shot(b, 'rejoindre')
    await b.getByLabel('Ton pseudo').fill('Hugo')
    await b.getByLabel('ID de partie').fill(gameId)
    await b.getByLabel('Code de la partie').fill(password)
    await b.getByRole('dialog').getByRole('button', { name: 'Rejoindre' }).click()
    await expect(a.getByText('Hugo', { exact: true })).toBeVisible()
    await click(a, '1')
    await click(a, 'Petite')
    await expect(b.getByRole('button', { name: 'Petite' })).toHaveAttribute('aria-pressed', 'true')
    await click(a, 'Je suis prêt')
    await click(b, 'Je suis prêt')
    await expect(a.getByRole('button', { name: 'Lancer la partie' })).toBeEnabled()
    await shot(a, 'lobby')
    await click(a, 'Lancer la partie')
    for (const p of [a, b]) {
      await expect(p.locator('canvas')).toBeVisible({ timeout: 15000 })
      await expect(p.getByTestId('active')).toContainText('Léa')
    }
    await click(a, 'Déplacer à droite')
    await shot(a, 'jeu')
    for (let i = 0; i < 5; i++) {
      const actor = i % 2 ? b : a
      const name = i % 2 ? 'Hugo' : 'Léa'
      for (const p of [a, b]) await expect(p.getByTestId('active')).toContainText(name)
      if (i === 1) await click(b, 'Déplacer à gauche')
      await click(actor, 'Tirer')
      if (i < 4) await expect(actor.getByTestId('active')).not.toContainText(name)
    }
    for (const p of [a, b]) await expect(p.getByTestId('winner')).toHaveText('Victoire de Léa !')
    await shot(a, 'victoire')
    for (const p of [a, b]) await click(p, 'Retour à l’accueil')
    for (const p of [a, b])
      await expect(p.getByRole('button', { name: 'Créer une partie' })).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await browser.close()
  }
})
