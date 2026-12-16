import { expect, test, type Page } from '@playwright/test'
import { action, click, create, join, leave, screen, shot, start, state } from './tools'
import { surface } from './surface'

async function fits(page: Page) {
  const issues = await page.evaluate(() => {
    const controls = [...document.querySelectorAll('button, input, .dashboard, .stage, .control-group')]
    const outside = controls.filter((el) => {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) return false
      return r.x < -0.5 || r.y < -0.5 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5
    })
    return outside.map((el) => el.className || el.getAttribute('aria-label'))
  })
  expect(issues).toEqual([])
}

test('Accueil au clavier, options locales, écran de projection, grandes cartes et animation désactivée', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  await a.setViewportSize({ width: 1920, height: 1080 })
  await a.goto('/')
  await expect(a.locator('.menu')).toBeVisible()
  await fits(a)
  await shot(a, 'accueil-large')
  await a.keyboard.press('Tab')
  await expect(a.getByRole('button', { name: 'Créer une partie' })).toBeFocused()
  await a.keyboard.press('ArrowUp')
  await expect(a.getByRole('button', { name: 'Options' })).toBeFocused()
  await a.keyboard.press('Enter')
  await expect(a.getByRole('dialog')).toBeVisible()
  await a.getByLabel('Animations').uncheck()
  await a.getByLabel('Effets sonores').uncheck()
  await shot(a, 'options')
  await a.keyboard.press('Escape')
  await a.reload()
  await expect(a.locator('html')).toHaveAttribute('data-motion', 'off')
  await click(a, 'Spectateur')
  await shot(a, 'regarder')
  await a.keyboard.press('Escape')
  const invitation = await create(a, 'WWWWWWWWWWWWWWWW')
  await join(b, invitation, 'Camille')
  await click(a, 'Grande')
  await expect(b.getByRole('button', { name: 'Grande' })).toHaveAttribute('aria-pressed', 'true')
  await expect(a.getByRole('button', { name: 'Activer le son' })).toBeVisible()
  await fits(a)
  await shot(a, 'lobby-large')
  await start(a, b)
  await expect(a.locator('.stage')).toHaveAttribute('aria-busy', 'false')
  await expect(a.getByTestId('active')).toContainText('WWWWWWWWWWWWWWWW')
  await fits(a)
  await shot(a, 'jeu-large')
  expect((await state(a)).terrain?.width).toBe(320)
  await click(a, 'Aide')
  await a.getByLabel('Effets sonores').check()
  await click(a, 'Fermer')
  await expect(a.getByRole('button', { name: 'Couper le son' })).toBeVisible()
  await a.keyboard.press('f')
  await expect(a.getByRole('button', { name: 'Vue globale' })).toBeVisible()
  await a.keyboard.press('v')
  await a.keyboard.press('2')
  await expect(a.getByRole('button', { name: 'Grenade' })).toHaveAttribute('aria-pressed', 'true')
  await a.keyboard.press('ArrowUp')
  await expect(a.getByLabel('Angle')).toHaveValue('1')
  const meter = a.getByRole('meter', { name: 'Puissance' })
  await expect(meter).toHaveAttribute('aria-valuenow', '0')
  await a.keyboard.press('1')
  await expect(a.getByRole('button', { name: 'Lance-roquettes' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await a.keyboard.press('3')
  await expect(a.getByRole('button', { name: 'Pistolet' })).toHaveAttribute('aria-pressed', 'true')
  await expect(meter).toHaveAttribute('aria-disabled', 'true')
  await action(a, () => a.keyboard.press('Space'))
  await expect(b.getByTestId('active')).toContainText('Camille')
  await expect(a.getByTestId('active')).toContainText('Camille')
  await click(a, 'Quitter')
  await shot(a, 'depart')
  await click(a, 'Rester')
  await leave(b)
  await leave(a)
  await b.close()
})

test('Navigation sur écran étroit, formulaire observateur et accès à toute la liste du lobby', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('.menu')).toBeVisible()
  await fits(page)
  await shot(page, 'accueil-portrait')
  await click(page, 'Spectateur')
  await page.getByLabel('ID de partie').fill('001234')
  await expect(page.getByLabel('ID de partie')).toHaveValue('001234')
  await click(page, 'Fermer')
  await create(page)
  await shot(page, 'lobby-portrait')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await leave(page)
})

test('Partie tactile en portrait, changement de tour puis pause sans débordement', async ({
  browser,
  page: b,
  baseURL,
}) => {
  const a = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await Promise.all([a.goto('/'), b.goto('/')])
  const invitation = await create(a)
  await join(b, invitation, 'Camille')
  await click(a, 'Petite')
  await click(a, '1')
  await start(a, b)
  const initial = await surface(a, b)
  await shot(a, 'jeu-portrait')
  await fits(a)
  await a.getByRole('button', { name: 'Centrer' }).tap()
  await a.getByRole('button', { name: 'Grenade' }).tap()
  await expect(a.getByRole('button', { name: 'Grenade' })).toHaveAttribute('aria-pressed', 'true')
  // L'API tap() ne permet pas de garder le doigt posé entre deux images.
  const touch = await a.context().newCDPSession(a)
  const box = (await a.getByRole('button', { name: 'Tirer' }).boundingBox())!
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] })
  await expect(a.locator('.stage')).toHaveAttribute('data-charge', '100')
  await shot(a, 'grenade-portrait')
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ ...finger, y: box.y - 40 }],
  })
  await expect(a.locator('.stage[data-charge]')).toHaveCount(0)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  expect((await state(b)).revision).toBe(initial.revision)
  await touch.detach()
  await a.getByRole('button', { name: 'Lance-roquettes' }).tap()
  await shot(a, 'zoom-portrait')
  await a.getByRole('button', { name: 'Pistolet' }).tap()
  await action(a, () => a.getByRole('button', { name: 'Déplacer à droite' }).tap())
  await action(a, () => a.getByRole('button', { name: 'Tirer' }).tap())
  await expect(b.getByTestId('active')).toContainText('Camille')
  expect((await state(a)).players[1].hamsters[0].hp).toBe(initial.players[1].hamsters[0].hp - 40)
  await leave(b)
  await expect(a.locator('.pause')).toBeVisible()
  await fits(a)
  await shot(a, 'pause-portrait')
  await leave(a)
  await a.close()
})
