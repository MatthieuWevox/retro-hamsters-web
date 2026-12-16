import { expect, type Page } from '@playwright/test'
import type { State } from '../shared/contract'
import { action, click, state } from './tools'

// Détecter la présence d'un toit avec les seuls segments publics du plateau.
export function underground(snapshot: State) {
  const rows = snapshot.terrain!.rows
  for (const { seat, hamsters } of snapshot.players) {
    for (const { number, x, y } of hamsters) {
      if (rows.slice(0, y).some((row) => row.some(([left, length]) => left <= x && x < left + length)))
        return { seat, number, x, y }
    }
  }
}

export async function openRoof(actor: Page) {
  await expect(actor.getByRole('button', { name: 'Lance-roquettes' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await actor.getByLabel('Angle').fill('90')
  await actor.getByLabel('Puissance').fill('100')
  return action(actor, () => click(actor, 'Tirer'))
}

// Les exercices de visée nécessitent que les cibles soient à la surface. Si la
// carte comporte un terrier, le joueur ouvre le toit puis saute à son tour
// suivant. Ses adversaires passent pour retrouver le même ordre de rotation.
export async function surface(...players: Page[]) {
  const initial = await state(players[0])
  expect(initial.turn).toMatchObject({ id: 1, seat: 1, hamster: 1 })
  const buried = underground(initial)
  if (!buried) return initial
  for (let cycle = 0; cycle < 2; cycle++) {
    for (let hamster = 1; hamster <= initial.settings.hamsters; hamster++) {
      for (const [index, actor] of players.entries()) {
        await expect(actor.getByTestId('active')).toContainText('À toi de jouer')
        if (buried.seat === index + 1 && buried.number === hamster) {
          if (cycle === 0) {
            await openRoof(actor)
            continue
          }
          // Chaque paire de voisins (1 et 2, puis 3 et 4) se fait face.
          const side = index % 2 === 0 ? 'droite' : 'gauche'
          await action(actor, () => click(actor, 'Sauter à ' + side))
          if (players.length === 4) {
            // Garder le deuxième duel visible par-dessus les deux bords du cratère.
            const back = side === 'droite' ? 'gauche' : 'droite'
            for (let i = 0; i < 2; i++) await action(actor, () => click(actor, 'Déplacer à ' + back))
          }
        }
        await action(actor, () => click(actor, 'Passer'))
      }
    }
  }
  await expect(players[0].getByTestId('active')).toContainText('À toi de jouer')
  const after = await state(players[0])
  expect(after.turn).toMatchObject({ seat: 1, hamster: 1 })
  expect(after.players[buried.seat - 1].hamsters[buried.number - 1].y).toBeLessThan(buried.y)
  return after
}

// Si un hamster a déjà perdu l'équivalent d'un tir en ouvrant le toit, le
// premier adversaire le visant tire en l'air. L'ordre des éliminations ainsi
// que les stocks finaux restent identiques sur les deux types de carte.
export function pistol(initial: State) {
  const injured = new Set(
    initial.players.flatMap((p) => p.hamsters.filter((h) => h.hp < initial.rules.hp)),
  )
  return async (actor: Page, seat: number, number = 1) => {
    await click(actor, 'Pistolet')
    const target = initial.players[seat - 1].hamsters[number - 1]
    if (injured.delete(target)) {
      expect(target.hp).toBe(initial.rules.hp - initial.rules.pistol.damage)
      await actor.getByLabel('Angle').fill('90')
    }
  }
}
