import { expect, test, type Page } from '@playwright/test'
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
  watch,
} from './tools'
import { surface } from './surface'

async function openDuel(a: Page, b: Page) {
  await a.goto('/')
  const invitation = await create(a)
  await join(b, invitation, 'Noé')
  await click(a, 'Petite')
  await click(a, '1')
  await expect(b.getByRole('button', { name: '1', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await start(a, b)
  await surface(a, b)
  return invitation
}

async function turns(first: Page, second: Page, count: number) {
  for (let turn = 0; turn < count; turn++) {
    const player = turn % 2 ? second : first
    await expect(player.getByTestId('active')).toContainText('À toi de jouer')
    if (turn < 2) {
      // S’écarter du rebord du terrier avant de subir le recul des deux balles.
      const side = (await state(player)).turn!.seat === 1 ? 'droite' : 'gauche'
      await action(player, () => click(player, 'Déplacer à ' + side))
    }
    await click(player, 'Pistolet')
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
  expect(before.turn?.seat).toBe(1)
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
  expect(after.turn?.id).toBe(before.turn!.id + 1)
  expect(after.elapsedMs).toBeGreaterThanOrEqual(60000)
  expect(after.revision).toBe(before.revision + 1)
  expect(after.players).toEqual(before.players)
  await turns(b, a, 5)
  for (const p of [a, b, v]) {
    await expect(p.getByTestId('winner')).toHaveText('Victoire de Noé !')
    const result = await state(p)
    expect(result.result).toEqual({ kind: 'winner', seat: 2, name: 'Noé' })
    expect(result.turn?.id).toBe(before.turn!.id + 5)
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
  await chargedShot(a, 70)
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

// Le pointeur vise le buste du sprite en vue globale. La grille du terrain
// fournit la position, sans accéder au code ou à la caméra de la scène.
async function targetAt(
  page: Page,
  snapshot: Awaited<ReturnType<typeof state>>,
  seat: number,
  hamster: number,
) {
  const target = snapshot.players.find((p) => p.seat === seat)!.hamsters[hamster - 1]
  expect(target.hp).toBeGreaterThan(0)
  const stage = page.locator('.stage')
  const bounds = (await stage.boundingBox())!
  const scale = bounds.width / snapshot.terrain!.width
  await stage.click({
    position: {
      x: (target.x + 0.5) * scale,
      y: (target.y - 0.5 - snapshot.rules.height / 2) * scale,
    },
  })
}

test('Manche par défaut en 17 tours, visée à la souris, rotation des deux équipes et éliminations', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  await a.goto('/')
  const invitation = await create(a)
  await join(b, invitation, 'Noé')
  await start(a, b)
  const initial = await surface(a, b)
  expect(initial.settings).toEqual({ map: 'medium', hamsters: 3, spectators: 'public' })
  await shot(a, 'jeu-standard')

  // Chaque paire vise son vis-à-vis. Noé passe son premier cycle. Après les deux premières
  // éliminations, ses hamsters 2 puis 3 rejouent directement sans recréer de personnage.
  const rotation = [1, 1, 2, 2, 3, 3, 1, 1, 2, 2, 3, 3, 1, 2, 2, 3, 3]
  for (const [index, hamster] of rotation.entries()) {
    const current = index % 2 ? b : a
    const active = current.getByTestId('active')
    await expect(active).toContainText('À toi de jouer')
    await expect(active).toContainText('Hamster nº ' + hamster)
    const snapshot = await state(current)
    expect(snapshot.turn).toMatchObject({ id: initial.turn!.id + index, seat: 1 + (index % 2), hamster })
    if (current === b && index < 6) {
      await action(b, () => click(b, 'Passer'))
      continue
    }
    await targetAt(current, snapshot, current === a ? 2 : 1, hamster)
    await click(current, 'Pistolet')
    if (index === 12) await shot(a, 'derniere-rotation')
    await action(current, () => click(current, 'Tirer'))
  }
  for (const p of [a, b]) {
    await expect(p.getByTestId('winner')).toHaveText('Victoire de Léa !')
    const final = await state(p)
    expect(final.turn?.id).toBe(initial.turn!.id + 16)
    expect(final.players.map((team) => team.inventory.pistol)).toEqual([1, 5])
    expect(final.players.map((team) => team.hamsters.map((h) => h.hp))).toEqual([
      [60, 20, 20],
      [0, 0, 0],
    ])
  }
  await shot(b, 'victoire-standard')
  for (const p of [a, b]) await click(p, 'Retour à l’accueil')
  await b.close()
})

test('Quatre joueurs voient la même victoire, les équipes éliminées passent leur tour', async ({
  browser,
  page,
  baseURL,
}) => {
  await page.goto('/')
  const invitation = await create(page)
  const players = [page]
  for (const name of ['Milo', 'Nina', 'Jo']) {
    const client = await screen(browser, baseURL)
    await join(client, invitation, name)
    await expect(page.getByText(name, { exact: true })).toBeVisible()
    players.push(client)
  }
  // Espacer les équipes pour que le relief du terrier ne bloque pas la finale.
  await click(page, 'Géante')
  await click(page, '1')
  await start(page, ...players.slice(1))
  const initial = await surface(...players)
  // Deux duels de voisins, suivis du face-à-face des deux équipes centrales.
  // L'équipe 1 choisit de passer au premier tour. Les numéros restent stables.
  const rounds = [
    [1, 0],
    [2, 1],
    [3, 4],
    [4, 3],
    [1, 2],
    [2, 1],
    [3, 4],
    [4, 3],
    [1, 2],
    [2, 1],
    [3, 4],
    [2, 3],
  ]
  for (const [index, [seat, target]] of rounds.entries()) {
    const current = players[seat - 1]
    await expect(current.getByTestId('active')).toContainText('À toi de jouer')
    const snapshot = await state(current)
    expect(snapshot.turn).toMatchObject({ seat, id: initial.turn!.id + index })
    if (target) {
      await targetAt(current, snapshot, target, 1)
      await click(current, 'Pistolet')
    }
    if (index === rounds.length - 1) await shot(current, 'finale-quatre')
    await action(current, () => click(current, target ? 'Tirer' : 'Passer'))
  }
  for (const client of players) {
    await expect(client.getByTestId('winner')).toHaveText('Victoire de Milo !')
    const final = await state(client)
    expect(final.players.map((p) => p.hamsters[0].hp)).toEqual([0, 20, 0, 0])
    expect(final.turn?.id).toBe(initial.turn!.id + rounds.length - 1)
  }
  await shot(players[1], 'victoire-quatre')
  await Promise.all(players.map((p) => click(p, 'Retour à l’accueil')))
  await Promise.all(players.slice(1).map((p) => p.close()))
})
