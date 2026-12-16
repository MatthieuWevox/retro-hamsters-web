import { test, expect } from '@playwright/test'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import {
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
  frames,
} from '../e2e/tools'

const run = promisify(execFile)
const cwd = process.env.RH_TEST_STACK
async function compose(operation: 'stop' | 'start' | 'restart', service: 'redis' | 'api') {
  // Réservé à une pile de recette jetable, hors de la suite ordinaire.
  if (!cwd) throw Error('Indiquer RH_TEST_STACK, le répertoire Compose de la pile de test isolée.')
  await run('docker', ['compose', operation, service], { cwd, timeout: 30000 })
}

test('Coupure Redis pendant le tour, terrain relu par HTTP, reprise des flux puis redémarrage du serveur', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  const stream = frames(b)
  await a.goto('/')
  const invitation = await create(a)
  await join(b, invitation, 'Noé')
  await click(a, 'Petite')
  await click(a, '1')
  await start(a, b)
  await ready(a)
  await ready(b)
  const before = await state(a)
  await a.keyboard.down('Space')
  await expect(a.locator('.stage[data-charge]')).toHaveCount(1)
  await compose('stop', 'redis')
  try {
    for (const p of [a, b]) await expect(p.locator('.stream')).toContainText('Flux interrompu')
    await expect(a.locator('.stage[data-charge]')).toHaveCount(0)
    await a.keyboard.up('Space')
    expect((await state(a)).revision).toBe(before.revision)
    await shot(a, 'flux-interrompu')
    await click(a, 'Lance-roquettes')
    await a.getByLabel('Angle').fill('-45')
    await chargedShot(a, 70)
    for (const p of [a, b])
      await expect(p.getByTestId('active')).toContainText('Noé', { timeout: 14000 })
    const after = await state(b)
    expect(after.revision).toBe(before.revision + 2)
    expect(after.turn?.id).toBe(2)
    expect(after.players.every((p) => p.connected)).toBe(true)
    expect(after.players[0].inventory).toEqual({ rocket: null, grenade: null, pistol: 10 })
    expect(after.terrain).not.toEqual(before.terrain)
    expect(stream.frames.some((frame) => frame.type === 'actionResolved')).toBe(false)
    // Attendre plus longtemps que le délai d'absence. Les battements restent indépendants.
    await a.waitForTimeout(15300)
    expect((await state(a)).players.every((p) => p.connected)).toBe(true)
    expect((await state(b)).turn?.id).toBe(2)
  } finally {
    await compose('start', 'redis')
  }
  for (const p of [a, b]) await expect(p.locator('.stream')).toHaveCount(0, { timeout: 17000 })
  const recovered = await state(a)
  expect(recovered.terrain).toEqual((await state(b)).terrain)
  expect(recovered.terrain).not.toEqual(before.terrain)
  expect(recovered.players[0].inventory).toEqual({ rocket: null, grenade: null, pistol: 10 })
  expect(recovered.revision).toBe(before.revision + 2)
  await click(b, 'Passer')
  await expect(a.getByTestId('active')).toContainText('Léa')
  await expect(a.getByRole('button', { name: 'Lance-roquettes' })).toContainText('∞')
  await expect.poll(() => stream.frames.filter((f) => f.type === 'turnChanged').length).toBe(1)
  await shot(a, 'flux-retabli')
  expect(stream.unsafe()).toBe(false)
  await compose('restart', 'api')
  for (const p of [a, b]) {
    await expect(p.locator('.poster')).toBeVisible({ timeout: 20000 })
    await expect(p.getByRole('alert')).toContainText(/redémarré/)
    expect(await p.evaluate(() => sessionStorage.getItem('rh.game.v2') === null)).toBe(true)
  }
  await shot(b, 'redemarrage')
  const next = await create(a)
  await join(b, next, 'Sam')
  await expect(a.getByText('Sam', { exact: true })).toBeVisible()
  expect((await state(a)).instanceId).not.toEqual(before.instanceId)
  await leave(b)
  await leave(a)
  await b.close()
})
