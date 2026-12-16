import { test, expect } from '@playwright/test'
import { click, create, frames, join, leave, ready, screen, shot, state, watch } from './tools'

test('Code avec zéro initial, cinq joueurs, passage de relais et destruction du lobby', async ({
  browser,
  page: a,
  baseURL,
}) => {
  await a.goto('/')
  const [b, c, d, e] = await Promise.all(Array.from({ length: 4 }, () => screen(browser, baseURL)))
  const original = await create(a)
  const invitation = { ...original, password: original.password === '0007' ? '0008' : '0007' }
  await click(a, 'Modifier')
  await shot(a, 'modifier')
  await a.getByLabel('Nouveau code').fill(invitation.password)
  await click(a, 'Enregistrer')
  await join(b, original)
  await expect(b.getByRole('alert')).toContainText('incorrect')
  await b.getByLabel('Code de la partie').fill(invitation.password)
  await b.getByRole('dialog').getByRole('button', { name: 'Rejoindre' }).click()
  await expect(a.getByText('Hugo', { exact: true })).toBeVisible()
  await click(b, 'Blanc')
  await expect(a.getByRole('button', { name: 'Blanc' })).toBeDisabled()
  await click(a, 'Je suis prêt')
  await click(b, 'Je suis prêt')
  await expect(a.getByRole('button', { name: 'Lancer la partie' })).toBeEnabled()
  await click(a, 'Grande')
  await expect(b.getByRole('button', { name: 'Je suis prêt' })).toBeVisible()
  await expect(a.getByRole('button', { name: 'Lancer la partie' })).toBeDisabled()
  await join(c, invitation, 'Zoé')
  await join(d, invitation, 'Yanis')
  await expect(a.locator('li.slot.empty')).toHaveCount(0)
  await join(e, invitation, 'Sol')
  await expect(e.getByRole('alert')).toContainText('occupées')
  await click(e, 'Fermer')
  await watch(e, invitation.id)
  await expect(e.getByText('Lecture seule')).toBeVisible()
  await shot(a, 'lobby-complet')
  await leave(a)
  await expect(b.getByRole('button', { name: 'Lancer la partie' })).toBeVisible()
  await click(b, 'Afficher')
  await expect
    .poll(async () => (await b.getByTestId('password').innerText()) === invitation.password)
    .toBe(true)
  await click(b, 'Masquer')
  await leave(b)
  await leave(c)
  await leave(d)
  await expect(e.locator('.poster')).toBeVisible({ timeout: 11000 })
  await Promise.all([b, c, d, e].map((p) => p.close()))
})

test('Spectateur public puis privé, flux privé filtré et commandes réellement refusées', async ({
  browser,
  page: a,
  baseURL,
}) => {
  await a.goto('/')
  const b = await screen(browser, baseURL)
  const v = await screen(browser, baseURL)
  const monitor = frames(v)
  const invite = await create(a)
  await watch(v, invite.id)
  await expect(v.getByText('Lecture seule')).toBeVisible()
  await ready(v)
  await expect(v.locator('.palette')).toHaveCount(0)
  await expect(v.getByTestId('password')).toHaveCount(0)
  await shot(v, 'spectateur-lobby')
  await click(a, 'Privé')
  await expect(v.locator('.poster')).toBeVisible({ timeout: 10000 })
  await watch(v, invite.id)
  await expect(v.getByRole('alert')).toContainText('incorrect')
  await v.getByLabel('Code si accès privé').fill(invite.password)
  await click(v, 'Regarder')
  await expect(v.getByText('Lecture seule')).toBeVisible()
  await ready(v)
  await join(b, invite)
  await expect(a.getByText('Hugo')).toBeVisible()
  await click(a, 'Message')
  await click(a, 'Salut !')
  await expect(b.locator('.bubble')).toContainText('Salut !')
  await expect(v.locator('.bubble')).toHaveCount(0)
  expect(monitor.frames.some((e) => e.type === 'social')).toBe(false)
  const blocked = await v.evaluate(async () => {
    const { token, gameId } = JSON.parse(sessionStorage.getItem('rh.game.v2')!)
    const attempts: [string, unknown][] = [
      ['me', { ready: true }],
      ['settings', { hamsters: 2 }],
      ['start', {}],
      ['social', { kind: 'emote', emote: 'gg' }],
      ['actions', { kind: 'pass', commandId: 'no', turnId: 1 }],
    ]
    return Promise.all(
      attempts.map(async ([name, body]) => {
        const res = await fetch('/api/v2/games/' + gameId + '/' + name, {
          method: ['me', 'settings'].includes(name) ? 'PATCH' : 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
          body: JSON.stringify(body),
        })
        return res.status
      }),
    )
  })
  expect(blocked).toEqual([403, 403, 403, 403, 403])
  expect((await state(v)).players.every((p) => !p.ready)).toBe(true)
  expect(monitor.unsafe()).toBe(false)
  await leave(v)
  await leave(b)
  await leave(a)
  await Promise.all([v.close(), b.close()])
})
