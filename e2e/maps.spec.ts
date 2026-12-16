import { test, expect } from '@playwright/test'
import { click, create, join, ready, screen, shot, start, state, watch, leave } from './tools'

test('Géante, zoom, ciblage, inventaire commun et arrivée d’un spectateur en cours de jeu', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  const v = await screen(browser, baseURL)
  await a.goto('/')
  const invite = await create(a)
  await join(b, invite, 'Camille')
  await click(a, 'Géante')
  await expect(b.getByRole('button', { name: 'Géante' })).toHaveAttribute('aria-pressed', 'true')
  await click(a, 'Noir')
  await click(b, 'Blanc')
  await start(a, b)
  await expect(a.locator('.stage canvas')).toBeVisible()
  expect((await state(a)).terrain?.width).toBe(480)
  await v.setViewportSize({ width: 1920, height: 1080 })
  await watch(v, invite.id)
  await expect(v.locator('.stage canvas')).toBeVisible()
  await ready(v)
  await expect(v.locator('.watch-bar')).toBeVisible()
  await expect(v.getByRole('button', { name: 'Tirer' })).toHaveCount(0)
  await expect(v.getByRole('button', { name: 'Message' })).toHaveCount(0)
  await shot(a, 'geante')
  await shot(v, 'spectateur')
  await click(v, 'Plein écran')
  await expect(v.getByRole('button', { name: 'Réduire' })).toBeVisible()
  await click(v, 'Réduire')
  await click(v, 'Repérer Camille')
  await expect(v.getByRole('button', { name: 'Vue globale' })).toBeVisible()
  await shot(v, 'spectateur-zoom')
  await click(a, 'Centrer')
  await click(a, 'Lance-roquettes')
  await a.locator('.stage').click({ position: { x: 350, y: 390 } })
  await expect(a.getByLabel('Angle')).not.toHaveValue('0')
  await a.getByLabel('Angle').fill('-45')
  await a.getByLabel('Puissance').fill('61')
  await shot(a, 'visee')
  const before = await state(a)
  await click(a, 'Tirer')
  // Le serveur a déjà résolu cette action. Ne révéler les dégâts de proximité dans
  // le bandeau qu'au moment où le terrain change visuellement.
  await expect(a.getByTestId('active')).toContainText('Résolution')
  await expect(a.getByTestId('active')).toContainText('100 PV')
  const team = a.getByRole('button', { name: 'Repérer Léa' })
  await expect(team).toContainText('300 PV')
  await expect(team).not.toContainText('300 PV')
  for (const p of [a, b, v])
    await expect(p.getByTestId('active')).toContainText('Camille', { timeout: 10000 })
  const after = await state(v)
  const remaining = after.players[0].hamsters.reduce((sum, h) => sum + h.hp, 0)
  expect(remaining).toBeLessThan(300)
  await expect(team).toContainText(remaining + ' PV')
  expect(after.players[0].inventory).toEqual({ rocket: null, grenade: null, pistol: 10 })
  expect(after.terrain).not.toEqual(before.terrain)
  expect((await state(a)).terrain).toEqual(after.terrain)
  await shot(a, 'cratere')
  await click(b, 'Passer')
  await expect(a.getByTestId('active')).toContainText('Hamster nº 2')
  await expect(a.getByRole('button', { name: 'Lance-roquettes' })).toContainText('∞')
  await click(a, 'Vue globale')
  await click(a, 'Aide')
  await shot(a, 'aide')
  await click(a, 'Fermer')
  await leave(v)
  await Promise.all([b.close(), v.close()])
})

test('Petite, quatre équipes et seize hamsters sur un écran 1 280 × 720', async ({
  browser,
  page: a,
  baseURL,
}) => {
  await a.goto('/')
  const invitation = await create(a)
  const players = await Promise.all([
    screen(browser, baseURL),
    screen(browser, baseURL),
    screen(browser, baseURL),
  ])
  for (const [i, p] of players.entries()) await join(p, invitation, ['Milo', 'Nina', 'Jo'][i])
  await click(a, 'Petite')
  await click(a, '4')
  await expect(a.locator('.slot.empty')).toHaveCount(0)
  await start(a, ...players)
  const snapshot = await state(a)
  expect(snapshot.terrain?.width).toBe(160)
  expect(snapshot.players.flatMap((p) => p.hamsters).filter((h) => h.hp === 100)).toHaveLength(16)
  await expect(a.locator('.team-button')).toHaveCount(4)
  await shot(a, 'seize')
  await click(a, 'Passer')
  for (const p of players) await expect(p.getByTestId('active')).toContainText('Milo')
  await Promise.all(players.map((p) => p.close()))
})

test('Vol en vue centrée sur la carte géante et arrivée d’un spectateur pendant la résolution', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL),
    v = await screen(browser, baseURL)
  await a.goto('/')
  const invitation = await create(a)
  await join(b, invitation, 'Camille')
  await click(a, 'Géante')
  await click(a, '1')
  await start(a, b)
  await click(a, 'Centrer')
  await click(a, 'Lance-roquettes')
  await a.getByLabel('Angle').fill('35')
  await a.getByLabel('Puissance').fill('84')
  await click(v, 'Spectateur')
  await v.getByLabel('ID de partie').fill(invitation.id)
  await shot(a, 'centrage')
  await click(a, 'Tirer')
  await expect(a.getByTestId('active')).toContainText('Résolution')
  await expect(a.getByRole('button', { name: 'Tirer' })).toBeDisabled()
  await click(v, 'Regarder')
  await shot(a, 'vol')
  for (const p of [a, b, v]) {
    await expect(p.getByTestId('active')).toContainText('Camille', { timeout: 10000 })
    const after = await state(p)
    expect(after.turn?.id).toBe(2)
    expect(after.players[0].inventory).toEqual({ rocket: null, grenade: null, pistol: 10 })
    expect(after.spectators).toBe(1)
  }
  await shot(a, 'apres-vol')
  await leave(v)
  await Promise.all([b.close(), v.close()])
})
