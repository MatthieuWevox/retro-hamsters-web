import { test, expect, chromium } from '@playwright/test'
import { executablePath } from '../playwright.config'

import { action, click, shot, state, frames, ready } from './tools'
import { surface } from './surface'
test('Deux navigateurs jouent chacun leur tour et voient le même vainqueur', async ({
  page: a,
  baseURL,
}) => {
  const browser = process.env.RH_PEER_WS
    ? await chromium.connect(process.env.RH_PEER_WS)
    : await chromium.launch({ executablePath })
  const b = await browser.newPage({
    baseURL: process.env.RH_PEER_WEB_URL ?? baseURL,
    viewport: { width: 1280, height: 720 },
  })
  const errors: string[] = []
  const feeds = [frames(a), frames(b)]
  try {
    for (const p of [a, b]) {
      p.on('pageerror', (error) => errors.push(error.name + ': ' + error.message))
      await p.goto('/')
    }
    await a.getByRole('button', { name: 'Créer une partie' }).waitFor()
    await shot(a, 'accueil')
    await click(a, 'Créer une partie')
    await shot(a, 'creation')
    await a.getByLabel('Ton pseudo').fill('Léa')
    await a.getByRole('dialog').getByRole('button', { name: 'Créer une partie' }).click()
    await click(a, 'Afficher')
    const password = await a.getByTestId('password').innerText()
    const gameId = await a.getByTestId('game-id').innerText()
    await click(a, 'Masquer')
    await click(b, 'Rejoindre')
    await shot(b, 'rejoindre')
    await b.getByLabel('Ton pseudo').fill('Hugo')
    await b.getByLabel('ID de partie').fill(gameId)
    await b.getByLabel('Code de la partie').fill(password)
    await b.getByRole('dialog').getByRole('button', { name: 'Rejoindre' }).click()
    await expect(a.getByText('Hugo', { exact: true })).toBeVisible()
    await click(a, '1')
    await click(a, 'Petite')
    await expect(b.getByRole('button', { name: 'Petite' })).toHaveAttribute('aria-pressed', 'true')
    await click(a, 'Je suis prêt')
    await click(b, 'Je suis prêt')
    await expect(a.getByRole('button', { name: 'Lancer la partie' })).toBeEnabled()
    await shot(a, 'lobby')
    await click(a, 'Lancer la partie')
    for (const p of [a, b]) {
      await expect(p.locator('.stage canvas')).toBeVisible({ timeout: 15000 })
      await expect(p.getByTestId('active')).toContainText('Léa')
    }
    await Promise.all([ready(a), ready(b)])
    const before = await surface(a, b)
    await action(a, () => click(a, 'Déplacer à droite'))
    expect((await state(b)).players[0].hamsters[0].x).toBeGreaterThan(before.players[0].hamsters[0].x)
    await a.waitForTimeout(650)
    await shot(a, 'jeu')
    for (let i = 0; i < 5; i++) {
      const actor = i % 2 ? b : a
      const name = i % 2 ? 'Hugo' : 'Léa'
      for (const p of [a, b]) await expect(p.getByTestId('active')).toContainText(name)
      if (i === 1) {
        const afterRecoil = (await state(b)).players[1].hamsters[0].x
        await action(b, () => click(b, 'Déplacer à gauche'))
        expect((await state(a)).players[1].hamsters[0].x).toBeLessThan(afterRecoil)
      }
      await click(actor, 'Pistolet')
      await action(actor, () => click(actor, 'Tirer'))
      if (i === 0) {
        const hit = await state(b)
        expect(hit.players[1].hamsters[0].x).toBe(before.players[1].hamsters[0].x + 3)
        expect(hit.players[1].hamsters[0].hp).toBe(60)
      }
      if (i < 4) await expect(actor.getByTestId('active')).not.toContainText(name)
    }
    for (const p of [a, b]) await expect(p.getByTestId('winner')).toHaveText('Victoire de Léa !')
    const [endA, endB] = await Promise.all([state(a), state(b)])
    expect(endA.result).toEqual({ kind: 'winner', seat: 1, name: 'Léa' })
    expect(endB.result).toEqual(endA.result)
    expect(endA.players.map((p) => p.hamsters[0].hp)).toEqual([20, 0])
    expect(endA.players.map((p) => p.inventory.pistol)).toEqual([7, 8])
    expect(endA.turn?.id).toBe(before.turn!.id + 4)
    expect(endA.revision).toBe(endB.revision)
    for (const feed of feeds) {
      expect(feed.unsafe()).toBe(false)
      expect(feed.frames.every((f) => f.version === 2)).toBe(true)
      expect(
        feed.frames.filter((f) => f.type === 'actionResolved' && f.revision > before.revision),
      ).toHaveLength(7)
      expect(feed.frames.filter((f) => f.type === 'finished')).toHaveLength(1)
    }
    await expect(a.getByRole('button', { name: 'Tirer' })).toBeDisabled()
    await shot(a, 'victoire')
    await shot(b, 'victoire-adversaire')
    for (const p of [a, b]) await click(p, 'Retour à l’accueil')
    for (const p of [a, b])
      await expect(p.getByRole('button', { name: 'Créer une partie' })).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await browser.close()
  }
})
