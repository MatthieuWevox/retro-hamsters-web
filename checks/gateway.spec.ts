import { test, expect } from '@playwright/test'
import { server } from '../gateway/server'
import { action, click, create, join, ready, screen, start, state, leave, frames } from '../e2e/tools'
import { surface } from '../e2e/surface'

test('Deux adaptateurs distincts et redémarrage de la passerelle du joueur actif', async ({
  browser,
  page: b,
}) => {
  const host = '127.0.0.1'
  let gateway = await server()
  const origin = await gateway.listen({ host, port: 0 })
  const port = Number(new URL(origin).port)
  const a = await screen(browser, origin)
  const stream = frames(a)
  try {
    await b.goto('/')
    const invitation = await create(a)
    await join(b, invitation, 'Noé')
    await click(a, '1')
    await click(a, 'Petite')
    await start(a, b)
    await surface(a, b)
    await action(a, () => click(a, 'Déplacer à droite'))
    const before = await state(b)
    await gateway.close()
    await expect(a.locator('.stream')).toContainText('Flux interrompu')
    await ready(b)
    gateway = await server()
    await gateway.listen({ host, port })
    await ready(a)
    const after = await state(a)
    expect(after.instanceId).toBe(before.instanceId)
    expect(after.turn?.id).toBe(before.turn?.id)
    expect(after.revision).toBe(before.revision + 1)
    expect(after.players).toEqual(before.players)
    expect(after.terrain).toEqual(before.terrain)
    await click(a, 'Pistolet')
    await action(a, () => click(a, 'Tirer'))
    await expect(b.getByTestId('active')).toContainText('Noé')
    await action(b, () => click(b, 'Passer'))
    await expect(a.getByTestId('active')).toContainText('Léa')
    expect(stream.unsafe()).toBe(false)
    expect(
      stream.frames.filter((e) => e.type === 'turnChanged' && e.revision > before.revision),
    ).toHaveLength(2)
    const final = await state(a)
    expect(final.players[1].hamsters[0].hp).toBe(before.players[1].hamsters[0].hp - 40)
    expect(final.players[0].inventory.pistol).toBe(9)
    await leave(b)
    await leave(a)
  } finally {
    await a.close()
    await gateway.close()
  }
})
