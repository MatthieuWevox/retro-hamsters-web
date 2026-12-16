import { expect, type Browser, type Page } from '@playwright/test'
import type { ActionAck, ActionReport, State } from '../shared/contract'

export const click = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click()
export async function shot(page: Page, name: string) {
  if (process.env.CAPTURES) {
    if (await page.locator('.stage').count()) {
      await expect(page.locator('.stage')).toHaveAttribute('aria-busy', 'false')
      // Laisser le panoramique de 225 ms achever la transition.
      await page.waitForTimeout(300)
    }
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(async () => {
      await Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => {})),
      )
    })
    await page.mouse.move(1, 1)
    await page.screenshot({ path: process.env.CAPTURES + '/' + name + '.png' })
  }
}
export type Invite = { id: string; password: string }

export async function screen(browser: Browser, baseURL: string | undefined) {
  const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 720 } })
  await page.goto('/')
  return page
}
export async function ready(page: Page) {
  await expect(page.locator('.stream')).toHaveCount(0, { timeout: 10000 })
}
export async function create(page: Page, name = 'Léa'): Promise<Invite> {
  await click(page, 'Créer une partie')
  await page.getByLabel('Ton pseudo').fill(name)
  await page.getByRole('dialog').getByRole('button', { name: 'Créer une partie' }).click()
  await click(page, 'Afficher')
  const password = await page.getByTestId('password').innerText()
  const id = await page.getByTestId('game-id').innerText()
  await click(page, 'Masquer')
  await ready(page)
  return { id, password }
}
export async function join(page: Page, { id, password }: Invite, name = 'Hugo') {
  await click(page, 'Rejoindre')
  await page.getByLabel('Ton pseudo').fill(name)
  await page.getByLabel('ID de partie').fill(id)
  await page.getByLabel('Code de la partie').fill(password)
  await page.getByRole('dialog').getByRole('button', { name: 'Rejoindre' }).click()
}
export async function watch(page: Page, id: string, password?: string) {
  await click(page, 'Spectateur')
  await page.getByLabel('ID de partie').fill(id)
  if (password) await page.getByLabel('Code si accès privé').fill(password)
  await click(page, 'Regarder')
}
export async function start(host: Page, ...others: Page[]) {
  await expect(host.getByRole('button', { name: 'Lancer la partie' })).toBeDisabled()
  await Promise.all(
    [host, ...others].map(async (p) => {
      await ready(p)
      await click(p, 'Je suis prêt')
    }),
  )
  await click(host, 'Lancer la partie')
  await Promise.all(
    [host, ...others].map((p) => expect(p.locator('.stage canvas')).toBeVisible({ timeout: 15000 })),
  )
}
export async function leave(page: Page) {
  await click(page, 'Quitter')
  await click(page, 'Confirmer le départ')
  await expect(page.locator('.poster')).toBeVisible()
}
export async function state(page: Page): Promise<State> {
  const snapshot = await page.evaluate(async () => {
    const { gameId, token } = JSON.parse(sessionStorage.getItem('rh.game.v2')!)
    const response = await fetch('/api/v2/games/' + gameId + '/state', {
      headers: { authorization: 'Bearer ' + token },
    })
    if (!response.ok) throw Error('État inaccessible')
    return response.json()
  })
  expect(snapshot.version).toBe(2)
  return snapshot
}
export async function session(page: Page) {
  return page.evaluate(
    () => JSON.parse(sessionStorage.getItem('rh.game.v2') ?? 'null')?.instanceId as string,
  )
}
export function frames(page: Page) {
  const frames: {
    instanceId: string
    type: string
    version: number
    revision: number
    action?: ActionReport
  }[] = []
  let unsafe = false
  page.on('websocket', (socket) => {
    if (!socket.url().endsWith('/stream')) return
    socket.on('framereceived', ({ payload }) => {
      const text = payload.toString()
      if (/"(?:adapterToken|redisPassword|token|password)"\s*:/.test(text)) unsafe = true
      const { instanceId, type, version, revision, data } = JSON.parse(text)
      if (instanceId) frames.push({ instanceId, type, version, revision, action: data?.action })
    })
  })
  return { frames, unsafe: () => unsafe }
}

export async function action(page: Page, play: () => Promise<void>) {
  const [ack] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/actions')),
    play(),
  ])
  expect(ack.status()).toBe(200)
  const body: ActionAck = await ack.json()
  expect(body.version).toBe(2)
  return body
}

// Suivre la valeur affichée plutôt qu’un délai fixe, y compris si Chromium
// ralentit quand plusieurs scènes sont ouvertes sur la même machine.
export async function chargedShot(page: Page, minimum: number, input: 'button' | 'keyboard' = 'button') {
  const fire = page.getByRole('button', { name: 'Tirer', exact: true })
  await expect(fire).toBeEnabled()
  if (input === 'button') await fire.hover()
  return action(page, async () => {
    if (input === 'keyboard') await page.keyboard.down('Space')
    else await page.mouse.down()
    try {
      await page.waitForFunction(
        (threshold) =>
          Number(document.querySelector('.stage')?.getAttribute('data-charge')) >= threshold,
        minimum,
        { timeout: 5000 },
      )
    } finally {
      if (input === 'keyboard') await page.keyboard.up('Space')
      else await page.mouse.up()
    }
  })
}
