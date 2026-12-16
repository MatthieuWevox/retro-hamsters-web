import { expect, test, type Page } from '@playwright/test'
import { action, click, create, join, ready, screen, shot, start, state, watch } from './tools'

async function openDuel(a: Page, b: Page) {
  await a.goto('/')
  const invitation = await create(a)
  await join(b, invitation, 'Noé')
  await click(a, 'Petite')
  await click(a, '1')
  await expect(b.getByRole('button', { name: '1', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await start(a, b)
  return invitation
}

async function turns(first: Page, second: Page, count: number) {
  for (let turn = 0; turn < count; turn++) {
    const player = turn % 2 ? second : first
    await expect(player.getByTestId('active')).toContainText('À toi de jouer')
    await action(player, () => click(player, 'Tirer'))
  }
}

test('Expiration réelle des 60 s puis victoire du deuxième joueur devant un spectateur', async ({
  browser,
  page: a,
  baseURL,
}) => {
  test.setTimeout(135000)
  const b = await screen(browser, baseURL)
  const v = await screen(browser, baseURL)
  const invite = await openDuel(a, b)
  await watch(v, invite.id)
  await expect(v.locator('.watch-bar')).toBeVisible()
  await ready(v)
  const before = await state(v)
  expect(before.turn?.id).toBe(1)
  await click(v, 'Aide')
  await expect(v.getByText('Observation en lecture seule')).toBeVisible()
  await expect(v.locator('dialog')).not.toContainText('Tirer')
  await shot(v, 'aide-spectateur')
  await click(v, 'Fermer')
  await expect(a.locator('.clock-box')).toHaveClass(/urgent/, { timeout: 60000 })
  await shot(a, 'dernières-secondes')
  for (const p of [a, b, v])
    await expect(p.getByTestId('active')).toContainText('Noé', { timeout: 15000 })
  const after = await state(b)
  expect(after.turn?.id).toBe(2)
  expect(after.elapsedMs).toBeGreaterThanOrEqual(60000)
  expect(after.revision).toBe(before.revision + 1)
  expect(after.players).toEqual(before.players)
  await turns(b, a, 5)
  for (const p of [a, b, v]) {
    await expect(p.getByTestId('winner')).toHaveText('Victoire de Noé !')
    const result = await state(p)
    expect(result.result).toEqual({ kind: 'winner', seat: 2, name: 'Noé' })
    expect(result.turn?.id).toBe(6)
    expect(result.players.map((p) => p.hamsters[0].hp)).toEqual([0, 20])
  }
  await shot(v, 'victoire-spectateur')
  for (const p of [a, b, v]) await click(p, 'Retour à l’accueil')
  await Promise.all([b.close(), v.close()])
})

test('Égalité par élimination simultanée lors du dernier tour joué à l’écran', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  await openDuel(a, b)
  await turns(a, b, 4)
  await expect(a.getByTestId('active')).toContainText('À toi de jouer')
  let current = await state(a)
  expect(current.players.map((p) => p.hamsters[0].hp)).toEqual([20, 20])
  // Le joueur traverse le creux. Les pas peuvent se terminer dès le début d'une chute.
  while (current.players[1].hamsters[0].x - current.players[0].hamsters[0].x > 8) {
    const from = current.players[0].hamsters[0].x
    await action(a, () => a.keyboard.press('ArrowRight'))
    current = await state(a)
    expect(current.players[0].hamsters[0].x).toBeGreaterThan(from)
  }
  await click(a, 'Lance-roquettes')
  await shot(a, 'duel-rapproche')
  await action(a, () => click(a, 'Tirer'))
  for (const p of [a, b]) {
    await expect(p.getByTestId('winner')).toHaveText('Égalité !')
    const result = await state(p)
    expect(result.result).toEqual({ kind: 'draw' })
    expect(result.players.map((team) => team.hamsters[0].hp)).toEqual([0, 0])
    await expect(p.getByRole('button', { name: 'Tirer' })).toBeDisabled()
  }
  await shot(a, 'egalite')
  for (const p of [a, b]) await click(p, 'Retour à l’accueil')
  await b.close()
})
