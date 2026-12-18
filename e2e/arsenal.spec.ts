import { test, expect, type Page } from '@playwright/test'
import {
  action,
  chargedShot,
  click,
  create,
  frames,
  join,
  leave,
  ready,
  screen,
  shot,
  start,
  state,
  watch,
} from './tools'
import { underground, openRoof, surface } from './surface'

const initialStock = { rocket: null, grenade: null, pistol: 10 }
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const active = (page: Page) => expect(page.getByTestId('active')).toContainText('À toi de jouer')

// Observer les animations dès leur démarrage, y compris si une machine lente
// n'a pas le temps de voir un attribut transitoire entre deux assertions.
async function animations(page: Page) {
  const stage = page.locator('.stage')
  await expect(stage).toHaveAttribute('aria-busy', 'false')
  const history = await stage.evaluateHandle((target) => {
    const finished: string[] = []
    new MutationObserver((changes) => {
      for (const change of changes) if (change.oldValue) finished.push(change.oldValue)
    }).observe(target, { attributeFilter: ['data-animation'], attributeOldValue: true })
    return finished
  })
  return (name: string) => expect.poll(() => history.evaluate((seen) => [...seen])).toContain(name)
}

test('Dix balles partagées entre trois hamsters, inventaire après reconnexion et stock épuisé', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  await a.goto('/')
  const invite = await create(a)
  await join(b, invite)
  await start(a, b)
  const before = await state(a)
  expect(before.rules.defaultWeapon).toBe('rocket')
  expect(before.players.map((p) => p.inventory)).toEqual([initialStock, initialStock])
  const pistol = button(a, 'Pistolet')
  const rocket = button(a, 'Lance-roquettes')
  for (let i = 0; i < 10; i++) {
    await active(a)
    await expect(a.getByTestId('active')).toContainText('Hamster nº ' + (1 + (i % 3)))
    await expect(rocket).toHaveAttribute('aria-pressed', 'true')
    await expect(rocket).toContainText('∞')
    await expect(button(a, 'Grenade')).toContainText('∞')
    await expect(pistol).toContainText('×' + (10 - i))
    await pistol.click()
    await expect(a.getByRole('meter', { name: 'Puissance' })).toHaveAttribute('aria-disabled', 'true')
    // Éviter les autres hamsters pour parcourir les dix tirs dans la même manche.
    await a.getByLabel('Angle').fill('90')
    await action(a, () => click(a, 'Tirer'))
    await active(b)
    const snapshot = await state(b)
    expect(snapshot.players[0].inventory).toEqual({ ...initialStock, pistol: 9 - i })
    expect(snapshot.players[1].inventory).toEqual(initialStock)
    await action(b, () => click(b, 'Passer'))
    if (i === 4) {
      await active(a)
      await a.reload()
      await active(a)
      await ready(a)
    }
  }
  await active(a)
  await expect(pistol).toContainText('×0')
  await expect(pistol).toBeDisabled()
  await a.keyboard.press('3')
  await expect(rocket).toHaveAttribute('aria-pressed', 'true')
  await shot(a, 'pistolet-vide')
  await leave(a)
  await leave(b)
  await b.close()
})

test('Grenade sur les écrans du joueur, de l’adversaire et du spectateur', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  const v = await screen(browser, baseURL)
  const clients = [a, b, v]
  const streams = clients.map(frames)
  await a.goto('/')
  const invite = await create(a)
  await join(b, invite)
  await click(a, 'Petite')
  await click(a, '1')
  await start(a, b)
  await watch(v, invite.id)
  await expect(v.locator('.watch-bar')).toContainText('×10')
  await expect(v.locator('.watch-bar')).toContainText(/∞.*∞/)
  await expect(button(v, 'Grenade')).toHaveCount(0)
  await Promise.all(clients.map(ready))
  const seen = await Promise.all(clients.map(animations))
  const [actor, other] = underground(await state(a))?.seat === 1 ? [b, a] : [a, b]
  if (actor === b) await action(a, () => click(a, 'Passer'))
  await active(actor)
  const before = await state(actor)
  await click(actor, 'Grenade')
  await expect(button(actor, 'Grenade')).toHaveAttribute('aria-pressed', 'true')
  await actor.getByLabel('Angle').fill('-72')
  await shot(actor, 'grenade')
  const { revision } = await chargedShot(actor, 21)
  const timer = (page: Page) => page.getByRole('timer', { name: 'Mèche de la grenade' })
  await Promise.all(clients.map((p) => expect(timer(p)).toBeVisible()))
  const pending = await state(other)
  expect(pending.players).toEqual(before.players)
  expect(pending.terrain).toEqual(before.terrain)
  await shot(actor, 'grenade-minuterie')
  await expect(actor.getByTestId('active')).toContainText('Résolution')
  await expect(button(actor, 'Tirer')).toBeDisabled()
  await Promise.all(seen.map((check) => check('grenade')))
  await active(other)
  await Promise.all(seen.map((check) => check('wave')))
  await Promise.all(clients.map((p) => expect(timer(p)).toHaveCount(0)))
  const after = await state(other)
  expect(after.turn?.id).toBe(before.turn!.id + 1)
  const changedRows = after.terrain!.rows.flatMap((row, y) =>
    JSON.stringify(row) === JSON.stringify(before.terrain!.rows[y]) ? [] : [y],
  )
  expect(changedRows.length).toBeGreaterThan(0)
  expect(after.players.map((p) => p.inventory)).toEqual([initialStock, initialStock])
  for (const [i, stream] of streams.entries()) {
    const volley = stream.frames.filter((f) => f.revision === revision)
    expect(volley.filter((f) => f.type === 'trajectory')).toHaveLength(1)
    expect(volley.filter((f) => f.action?.kind === 'grenade')).toHaveLength(1)
    const launch = volley.find((f) => f.action)?.action
    expect(launch?.impact).toBeNull()
    expect(launch?.damage).toEqual([])
    expect(launch?.changedRows).toEqual([])
    const detonation = stream.frames.filter((f) => f.revision === revision + 1)
    expect(detonation).toHaveLength(1)
    expect(detonation[0].action?.kind).toBe('grenade')
    expect(detonation[0].action?.impact).toBeTruthy()
    expect(detonation[0].action?.changedRows).toEqual(changedRows)
    const observed = await state(clients[i])
    expect(observed.terrain).toEqual(after.terrain)
    expect(observed.players).toEqual(after.players)
  }
  await shot(actor, 'grenade-impact')
  await leave(v)
  await leave(a)
  await leave(b)
  await Promise.all([v.close(), b.close()])
})

async function smallDuel(a: Page, b: Page) {
  const feeds = [a, b].map(frames)
  await a.goto('/')
  const invite = await create(a)
  await join(b, invite)
  await click(a, 'Petite')
  await click(a, '1')
  await start(a, b)
  const initial = await state(a)
  const buried = underground(initial)
  // GAME_SEED=5 côté serveur pour exiger le parcours complet sans hasard.
  if (process.env.RH_EXPECT_BURROW === '1') expect(buried?.seat).toBe(1)
  const [actor, other] = buried?.seat === 2 ? [b, a] : [a, b]
  if (actor === b) await action(a, () => click(a, 'Passer'))
  await active(actor)
  return { initial, buried, actor, other, feeds }
}

async function verifyHealth(pages: Page[], seat: number, hp: number) {
  for (const page of pages) {
    const team = (await state(page)).players[seat - 1]
    expect(team.hamsters[0].hp).toBe(hp)
    await expect(button(page, 'Repérer ' + team.name)).toContainText(hp + ' PV')
  }
}

test('Un tir contre une paroi proche blesse le hamster sur les deux écrans', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  const { initial, buried, actor, other, feeds } = await smallDuel(a, b)
  const seat = buried?.seat ?? 1
  await verifyHealth([a, b], seat, 100)
  // Sur une carte aléatoire sans terrier, le sol est la paroi la plus proche.
  await actor.getByLabel('Angle').fill(buried ? '0' : '-90')
  const { revision } = await chargedShot(actor, 100)
  if (process.env.CAPTURES) {
    await actor.waitForFunction(
      () => document.querySelector('.stage')?.getAttribute('data-animation') === 'wave',
      undefined,
      { timeout: 3000 },
    )
    // Viser la fin de la propagation pour que la capture montre le rayon du souffle.
    await actor.waitForTimeout(140)
    await actor.screenshot({ path: process.env.CAPTURES + '/onde-roquette.png' })
  }
  await active(other)
  const after = await state(other)
  const hp = after.players[seat - 1].hamsters[0].hp
  expect(hp).toBeGreaterThan(0)
  expect(hp).toBeLessThan(100)
  expect(after.terrain).not.toEqual(initial.terrain)
  await verifyHealth([a, b], seat, hp)
  for (const feed of feeds) {
    const report = feed.frames.find((f) => f.revision === revision && f.action)?.action
    expect(report?.kind).toBe('rocket')
    if (buried) expect(report?.impact?.y).toBe(buried.y - Math.floor(initial.rules.height / 2))
    expect(report?.damage).toContainEqual(expect.objectContaining({ seat, hamster: 1, cause: 'splash' }))
  }
  await shot(actor, buried ? 'terrier-paroi' : 'impact-proche')
  await leave(a)
  await leave(b)
  await b.close()
})

test('Sortie du terrier à 100 PV en un seul saut au tour suivant', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  const { initial, buried, actor, other, feeds } = await smallDuel(a, b)
  const seen = await Promise.all([a, b].map(animations))
  await expect(button(actor, 'Creuser')).toHaveCount(0)
  await expect(button(other, 'Sauter à droite')).toBeDisabled()
  if (buried) {
    await expect(actor.locator('.burrow-hint')).toContainText('90°')
    await shot(actor, 'terrier')
    await click(actor, 'Centrer')
    await shot(actor, 'terrier-zoom')
    const { revision, turnId } = await openRoof(actor)
    await active(other)
    await Promise.all(seen.map((check) => check('rocket')))
    const opened = await state(other)
    expect(opened.terrain).not.toEqual(initial.terrain)
    expect(underground(opened)).toBeUndefined()
    expect(opened.players[buried.seat - 1].inventory).toEqual(initialStock)
    await verifyHealth([a, b], buried.seat, 100)
    for (const feed of feeds) {
      const report = feed.frames.find((f) => f.revision === revision && f.action)?.action
      expect(report?.kind).toBe('rocket')
      expect(report?.damage).toEqual([])
      expect(report?.changedRows.length).toBeGreaterThan(0)
    }
    await action(other, () => click(other, 'Passer'))
    await active(actor)
    expect((await state(actor)).turn?.id).toBe(turnId + 2)
    // La caméra suit le hamster actif. Revenir au fond du trou avant de capturer le toit ouvert.
    await expect(actor.locator('.burrow-hint')).toContainText('saute')
    await shot(actor, 'terrier-ouvert')
  }
  const before = await state(actor)
  const index = before.turn!.seat - 1
  const from = before.players[index].hamsters[0]
  const direction = index === 0 ? 'droite' : 'gauche'
  const jump = await action(actor, () => click(actor, 'Sauter à ' + direction))
  await Promise.all(seen.map((check) => check('jump')))
  for (const feed of feeds) {
    const reports = feed.frames.filter((f) => f.revision === jump.revision && f.action)
    expect(reports).toHaveLength(1)
    expect(reports[0].action).toMatchObject({ kind: 'jump', from: { x: from.x, y: from.y } })
  }
  const after = await state(other)
  const to = after.players[index].hamsters[0]
  expect((to.x - from.x) * (index === 0 ? 1 : -1)).toBeGreaterThan(0)
  if (buried) {
    // Le toit dépasse du plateau. Vérifier le sol sous le hamster à l'arrivée,
    // une fois la voûte supprimée, et la hauteur du plateau des deux joueurs.
    const surface = after.terrain!.rows.findIndex((row) =>
      row.some(([left, length]) => left <= to.x && to.x < left + length),
    )
    expect(after.revision).toBe(before.revision + 1)
    expect(to.y).toBe(surface - 1)
    expect(to.y).toBe(initial.players[1 - index].hamsters[0].y)
    await verifyHealth([a, b], buried.seat, 100)
    for (const page of [a, b]) await expect(page.getByTestId('active')).toContainText('100 PV')
  }
  expect(after.terrain).toEqual(before.terrain)
  expect(after.turn).toMatchObject({
    id: before.turn!.id,
    seat: before.turn!.seat,
    deadline: before.turn!.deadline,
  })
  expect(after.players[index].inventory).toEqual(initialStock)
  await active(actor)
  if (buried) {
    await expect(actor.locator('.burrow-hint')).toHaveCount(0)
    await click(actor, 'Vue globale')
  }
  await shot(actor, buried ? 'terrier-sortie' : 'saut')
  await actor.reload()
  await active(actor)
  await ready(actor)
  const resumed = await state(actor)
  expect(resumed.players).toEqual(after.players)
  expect(resumed.terrain).toEqual(after.terrain)
  expect(resumed.turn?.id).toBe(after.turn?.id)
  await action(actor, () => click(actor, 'Passer'))
  await active(other)
  const shortcut = actor === a ? 'Shift+ArrowLeft' : 'Shift+ArrowRight'
  const keyboardJump = await action(other, () => other.keyboard.press(shortcut))
  const result = await state(other)
  expect(result.turn?.id).toBe(keyboardJump.turnId)
  await expect
    .poll(
      () => feeds[0].frames.find((f) => f.revision === keyboardJump.revision && f.action)?.action?.kind,
    )
    .toBe('jump')
  await leave(a)
  await leave(b)
  await b.close()
})

test('Souffle en surface puis reprise pendant la mèche, y compris sans animations', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const b = await screen(browser, baseURL)
  await click(b, 'Options')
  await b.getByLabel('Animations').uncheck()
  await b.keyboard.press('Escape')
  await a.goto('/')
  const invite = await create(a)
  await join(b, invite)
  await click(a, 'Petite')
  await click(a, '1')
  await start(a, b)
  const before = await surface(a, b)
  await a.getByLabel('Angle').fill('-45')
  await chargedShot(a, 100)
  await active(b)
  const blast = await state(b)
  expect(blast.players[0].hamsters[0].x).toBeLessThan(before.players[0].hamsters[0].x)
  expect(blast.players[1].hamsters).toEqual(before.players[1].hamsters)
  expect((await state(a)).players).toEqual(blast.players)
  await click(b, 'Grenade')
  await b.getByLabel('Angle').fill('-90')
  // Un clic bref au bouton lance la grenade à faible puissance.
  await action(b, () => click(b, 'Tirer'))
  await expect(b.getByRole('timer', { name: 'Mèche de la grenade' })).toBeVisible()
  const pending = await state(b)
  expect(pending.players).toEqual(blast.players)
  expect(pending.terrain).toEqual(blast.terrain)
  await a.reload()
  await ready(a)
  await active(a)
  const after = await state(a)
  expect(after.players[1].hamsters[0].hp).toBeLessThan(100)
  expect(after.players[1].hamsters[0].y).toBeGreaterThan(blast.players[1].hamsters[0].y)
  expect(after.terrain).not.toEqual(blast.terrain)
  const other = await state(b)
  expect(after.players).toEqual(other.players)
  expect(after.terrain).toEqual(other.terrain)
  expect(after.turn?.id).toBe(before.turn!.id + 2)
  await leave(a)
  await leave(b)
  await b.close()
})
