import type { Fall, Physics, Point, Terrain } from '../../shared/contract'
import { solid } from './ground'

// Les extrémités et la chute viennent du serveur. L'interpolation ne décide
// ni des collisions ni des dégâts et finit avant l'ouverture du tour suivant.
export function knockback(
  before: Point,
  after: Point,
  fall: Fall | undefined,
  elapsed: number,
  impact: Point,
  kind: 'rocket' | 'grenade' | 'pistol',
  physics: Physics | undefined,
  terrain: Terrain,
  height: number,
) {
  const to = fall?.from ?? after
  const wave = kind !== 'pistol' ? physics?.[kind] : undefined
  const dy = before.y - Math.floor(height / 2) - impact.y
  const distance = Math.hypot(before.x - impact.x, dy)
  const fraction = wave?.waveRadius ? distance / wave.waveRadius : Infinity
  const delay = fraction < 1 ? fraction * (physics?.waveMs ?? 0) : 0
  let lift = wave && fraction < 1 ? Math.round((1 - fraction) * wave.lift * (dy > 0 ? 0.5 : 1)) : 0
  for (let i = 1; i <= lift; i++) {
    const y = before.y - height + 1 - i
    if (y < 0 || solid(terrain, { x: before.x, y })) {
      lift = i - 1
      break
    }
  }
  const moving = before.x !== to.x || before.y !== to.y || lift > 0
  const travel = moving ? (kind === 'pistol' ? 165 : fall ? 165 : 240) : 0
  const t = travel ? Math.min(1, Math.max(0, (elapsed - delay) / travel)) : 1
  const progress = kind === 'pistol' ? 1 - (1 - t) ** 3 : t
  const air = fall ? Math.min(320, 530 - delay - travel) : 0
  const falling = air ? Math.max(0, Math.min(1, (elapsed - delay - travel) / air)) : 0
  return {
    x: before.x + (to.x - before.x) * progress,
    y:
      before.y + (to.y - before.y) * progress - 4 * lift * t * (1 - t) + (after.y - to.y) * falling ** 2,
    delay,
    landing: delay + travel + air,
  }
}
