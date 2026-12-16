import { test, expect } from '@playwright/test'
import {
  action,
  chargedShot,
  click,
  create,
  join,
  ready,
  screen,
  shot,
  start,
  state,
  leave,
} from './tools'

test('Perte de présence, pause visible, reprise par un remplaçant et révocation du titulaire', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  const c = await screen(browser, baseURL)
  await a.goto('/')
  const invitation = await create(a)
  await join(b, invitation, 'Noé')
  await start(a, b)
  await action(a, () => click(a, 'Déplacer à droite'))
  await a.context().setOffline(true)
  await expect(b.getByRole('heading', { name: 'Partie en pause' })).toBeVisible({ timeout: 23000 })
  const frozen = await state(b)
  expect(frozen.pausedSeat).toBe(1)
  await shot(b, 'pause')
  await join(c, invitation)
  await expect(c.getByText(/Tu reprendras la place de Léa/)).toBeVisible()
  await shot(c, 'remplacement')
  expect((await state(b)).turn).toEqual(frozen.turn)
  expect((await state(b)).elapsedMs).toEqual(frozen.elapsedMs)
  await click(c, 'Confirmer la reprise')
  await expect(c.getByTestId('active')).toContainText('Léa')
  await ready(c)
  await expect(b.locator('.pause')).toHaveCount(0)
  await expect(c.getByRole('alert')).toContainText('Tu joues sous le nom de Léa')
  await expect(b.getByRole('alert')).toContainText('Partie reprise')
  await shot(c, 'reprise')
  const after = await state(c)
  expect(after.players[0].name).toBe('Léa')
  expect(after.players[0].hamsters).toEqual(frozen.players[0].hamsters)
  expect(after.players[0].inventory).toEqual(frozen.players[0].inventory)
  expect(after.turn?.hamster).toBe(frozen.turn?.hamster)
  expect(after.turn!.remainingMs).toBeLessThanOrEqual(frozen.turn!.remainingMs)
  expect(after.terrain).toEqual(frozen.terrain)
  await a.context().setOffline(false)
  await expect(a.getByRole('alert')).toContainText(/place déjà reprise/, { timeout: 11000 })
  await expect(a.locator('.poster')).toBeVisible()
  await click(c, 'Passer')
  await expect(b.getByTestId('active')).toContainText('Noé')
  await Promise.all([b.close(), c.close()])
})

test('Un rechargement et une reconnexion tardive conservent le tour sans rejouer le mouvement', async ({
  browser,
  page: a,
  baseURL,
}) => {
  await a.goto('/')
  const b = await screen(browser, baseURL)
  const invite = await create(a)
  await join(b, invite, 'Camille')
  await start(a, b)
  await action(a, () => a.keyboard.press('ArrowRight'))
  const s = await state(b)
  await a.reload()
  await expect(a.getByTestId('active')).toContainText('Léa')
  await ready(a)
  expect((await state(a)).players[0].hamsters).toEqual(s.players[0].hamsters)
  await a.context().setOffline(true)
  await expect(b.locator('.pause')).toBeVisible({ timeout: 23000 })
  const frozen = await state(b)
  await a.context().setOffline(false)
  await expect(b.locator('.pause')).toHaveCount(0, { timeout: 11000 })
  await ready(a)
  const resumed = await state(a)
  expect(resumed.turn?.id).toBe(frozen.turn?.id)
  expect(resumed.players[0].hamsters).toEqual(s.players[0].hamsters)
  await chargedShot(a, 70, 'keyboard')
  await expect(b.getByTestId('active')).toContainText('Camille')
  await leave(b)
  await expect(a.locator('.pause')).toBeVisible()
  await leave(a)
  await b.close()
})

test('Perte de la première réponse HTTP de reprise après rotation réelle du jeton', async ({
  browser,
  page: a,
  baseURL,
}) => {
  await a.goto('/')
  const b = await screen(browser, baseURL)
  const invite = await create(a)
  await join(b, invite, 'Camille')
  await start(a, b)
  await action(a, () => click(a, 'Déplacer à droite'))
  const before = await state(b)
  const statuses: number[] = []
  await a.route('**/resume', async (route) => {
    const response = await route.fetch()
    statuses.push(response.status())
    // Le service a déjà traité la demande. Seule la réponse n'arrive pas au navigateur.
    if (statuses.length === 1) await route.abort('connectionreset')
    else await route.fulfill({ response })
  })
  await a.reload()
  await expect(a.getByRole('alert')).toContainText('reconnexion')
  await expect(a.getByTestId('active')).toContainText('Léa', { timeout: 14000 })
  await ready(a)
  const recovered = await state(a)
  expect(statuses).toEqual([200, 200])
  expect(recovered.revision).toBe(before.revision + 1)
  expect(recovered.players).toEqual(before.players)
  expect(recovered.turn?.id).toBe(before.turn?.id)
  expect(await a.evaluate(() => !JSON.parse(sessionStorage.getItem('rh.game.v2')!).resumeId)).toBe(true)
  await action(a, () => click(a, 'Passer'))
  await expect(b.getByTestId('active')).toContainText('Camille')
  await leave(a)
  await leave(b)
  await b.close()
})
