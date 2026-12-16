import { expect, test as base, type Page } from '@playwright/test'
import type { Action } from '../shared/contract'
import { action, click, create, join, leave, start, state } from './tools'
import { underground } from './surface'

const test = base.extend<{ peer: Page }>({
  peer: async ({ browser, baseURL }, use) => {
    const peer = await browser.newPage({ baseURL })
    await use(peer)
    await peer.close()
  },
})

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const meter = (page: Page) => page.getByRole('meter', { name: 'Puissance', exact: true })
const active = (page: Page) => expect(page.getByTestId('active')).toContainText('À toi de jouer')

async function duel(a: Page, b: Page, single = false) {
  await Promise.all([a.goto('/'), b.goto('/')])
  await join(b, await create(a))
  if (single) {
    await click(a, 'Petite')
    await click(a, '1')
  }
  await start(a, b)
  await active(a)
}

// Observer aussi les requêtes refusées ou dupliquées, invisibles dans l’état stable.
function commands(page: Page) {
  const sent: Action[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/actions'))
      sent.push(request.postDataJSON())
  })
  return sent
}

async function idle(page: Page) {
  await expect(page.locator('.stage[data-charge]')).toHaveCount(0)
  await expect(meter(page)).toHaveAttribute('aria-valuenow', '0')
}

async function power(page: Page, value: number) {
  await expect(page.locator('.stage')).toHaveAttribute('data-charge', String(value))
  await expect(meter(page)).toHaveAttribute('aria-valuenow', String(value))
}

// Contrôler la durée du geste sans suspendre requestAnimationFrame. Phaser
// continue à dessiner et le serveur conserve ses propres échéances.
async function timed(page: Page, gesture: (elapsed: (ms: number) => Promise<void>) => Promise<void>) {
  const timer = await page.evaluateHandle(() => {
    const origin = performance.now()
    const original = performance.now
    let elapsed = 0
    performance.now = () => origin + elapsed
    return {
      set(ms: number) {
        elapsed = ms
      },
      restore() {
        performance.now = original
      },
    }
  })
  try {
    await gesture((ms) => timer.evaluate((t, ms) => t.set(ms), ms))
  } finally {
    await timer.evaluate((t) => t.restore())
    await timer.dispose()
  }
}

test('Charge à 0, 750 et 1 500 ms, tir unique au relâchement et pistolet immédiat', async ({
  page: a,
  peer: b,
}) => {
  await duel(a, b)
  const first = commands(a)
  const second = commands(b)
  await idle(a)
  await timed(a, async () => {
    await a.keyboard.down('Space')
    await power(a, 10)
    expect(first).toHaveLength(0)
    await action(a, () => a.keyboard.up('Space'))
  })
  await active(b)
  expect(first).toMatchObject([{ kind: 'rocket', power: 10 }])
  await idle(a)

  await click(b, 'Grenade')
  await button(b, 'Tirer').hover()
  await timed(b, async (elapsed) => {
    await b.mouse.down()
    await elapsed(750)
    await power(b, 55)
    await idle(a)
    expect(second).toHaveLength(0)
    await action(b, () => b.mouse.up())
  })
  await active(a)
  expect(second).toMatchObject([{ kind: 'grenade', power: 55 }])
  await idle(b)

  await timed(a, async (elapsed) => {
    await a.keyboard.down('Space')
    await elapsed(750)
    await power(a, 55)
    await a.keyboard.down('Space') // Répétition du clavier, sans recommencer la charge.
    await elapsed(1500)
    await power(a, 100)
    await elapsed(2000)
    await power(a, 100)
    await idle(b)
    expect(first).toHaveLength(1)
    if (process.env.CAPTURES) await a.screenshot({ path: process.env.CAPTURES + '/charge.png' })
    await action(a, () => a.keyboard.up('Space'))
  })
  await active(b)
  expect(first).toMatchObject([
    { kind: 'rocket', power: 10 },
    { kind: 'rocket', power: 100 },
  ])
  await idle(a)

  await click(b, 'Pistolet')
  await expect(meter(b)).toHaveAttribute('aria-disabled', 'true')
  await action(b, () => b.keyboard.down('Space'))
  await b.keyboard.down('Space')
  await b.keyboard.up('Space')
  await active(a)
  await idle(b)
  expect(second).toMatchObject([{ kind: 'grenade', power: 55 }, { kind: 'pistol' }])
  expect(second[1]).not.toHaveProperty('power')
  expect((await state(a)).players[1].inventory.pistol).toBe(9)
  await leave(a)
  await leave(b)
})

test('Échap, perte de focus et annulation du pointeur interrompent la charge sans tir', async ({
  page: a,
  peer: b,
}) => {
  await duel(a, b)
  const before = await state(b)
  const sent = commands(a)
  const charging = () => expect(a.locator('.stage')).toHaveAttribute('data-charge', /^(?:[1-9]\d|100)$/)
  for (const cancel of [
    () => a.keyboard.press('Escape'),
    () => a.evaluate(() => window.dispatchEvent(new Event('blur'))),
  ]) {
    await a.keyboard.down('Space')
    await charging()
    await cancel()
    await idle(a)
    await a.keyboard.up('Space')
  }
  const fire = button(a, 'Tirer')
  await fire.hover()
  await a.mouse.down()
  await charging()
  await fire.dispatchEvent('pointercancel', { pointerType: 'mouse', pointerId: 1, isPrimary: true })
  await idle(a)
  await a.mouse.up()
  expect((await state(b)).revision).toBe(before.revision)
  expect(sent).toHaveLength(0)
  await action(a, () => click(a, 'Passer'))
  await active(b)
  expect(sent).toMatchObject([{ kind: 'pass' }])
  await leave(a)
  await leave(b)
})

test('Les flèches pilotent le hamster depuis un bouton ou l’angle, jamais depuis le chat', async ({
  page: a,
  peer: b,
}) => {
  await duel(a, b, true)
  const [actor, other] = underground(await state(a))?.seat === 1 ? [b, a] : [a, b]
  if (actor === b) await action(a, () => click(a, 'Passer'))
  await active(actor)
  const before = await state(other)
  const sent = commands(actor)
  const angle = actor.getByLabel('Angle', { exact: true })
  await click(actor, 'Message')
  const input = actor.getByLabel('Ton message')
  await input.pressSequentially('2 3')
  for (const key of ['ArrowLeft', 'Shift+ArrowRight', 'ArrowUp']) await input.press(key)
  await expect(input).toHaveValue('2 3')
  await input.press('Escape')
  await expect(button(actor, 'Lance-roquettes')).toHaveAttribute('aria-pressed', 'true')
  await expect(angle).toHaveValue('0')
  await idle(actor)
  expect(sent).toHaveLength(0)

  await button(actor, 'Lance-roquettes').focus()
  await action(actor, () => actor.keyboard.press('ArrowRight'))
  await angle.focus()
  await action(actor, () => actor.keyboard.press('ArrowLeft'))
  await expect(angle).toHaveValue('0')
  await actor.keyboard.press('ArrowUp')
  await expect(angle).toHaveValue('1')
  await actor.keyboard.press('ArrowDown')
  await expect(angle).toHaveValue('0')
  await action(actor, () => actor.keyboard.press('Shift+ArrowRight'))
  await action(actor, () => actor.keyboard.press('Shift+ArrowLeft'))
  expect(sent).toMatchObject([
    { kind: 'move', direction: 'right' },
    { kind: 'move', direction: 'left' },
    { kind: 'jump', direction: 'right' },
    { kind: 'jump', direction: 'left' },
  ])
  const after = await state(other)
  expect(after.revision).toBe(before.revision + 4)
  expect(after.turn?.deadline).toBe(before.turn?.deadline)
  await leave(a)
  await leave(b)
})
