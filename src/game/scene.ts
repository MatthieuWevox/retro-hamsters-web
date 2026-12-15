import Phaser from 'phaser'
import type { State } from '../../shared/contract'
import { colors } from '../components/common'

export interface SceneView {
  state: State
  angle: number
  direction: 'left' | 'right'
  global: boolean
}

export function mount(parent: HTMLElement, initial: SceneView) {
  let view = initial
  class Arena extends Phaser.Scene {
    private paint!: Phaser.GameObjects.Graphics
    private last?: SceneView
    private labels: Phaser.GameObjects.Text[] = []
    create() {
      this.paint = this.add.graphics()
    }
    update() {
      if (this.last === view) return
      this.last = view
      const { state, angle, direction, global } = view
      const terrain = state.terrain!
      const player = state.players.find((p) => p.seat === state.turn!.seat)!
      const active = player.hamsters.find((h) => h.number === state.turn!.hamster)!
      const scale = global ? 1600 / terrain.width : Math.max(1600 / terrain.width, 9)
      const ox = Phaser.Math.Clamp(804 - active.x * scale, 1600 - terrain.width * scale, 0)
      const oy = Phaser.Math.Clamp(450 - active.y * scale, 900 - terrain.height * scale, 0)
      const draw = this.paint.clear()
      this.labels.forEach((label) => label.destroy())
      this.labels = []
      draw.fillStyle(0x743c72)
      terrain.rows.forEach((row, y) =>
        row.forEach(([x, len]) =>
          draw.fillRect(ox + x * scale, oy + y * scale, len * scale + 0.5, scale + 0.5),
        ),
      )
      for (const team of state.players)
        for (const unit of team.hamsters) {
          if (!unit.hp) continue
          const color = parseInt(colors[team.color].slice(1), 16)
          const x = ox + (unit.x + 0.5) * scale
          const y = oy + (unit.y + 1) * scale
          draw.fillStyle(color).fillCircle(x, y - 3.5 * scale, 3.5 * scale)
          draw
            .fillCircle(x - 2 * scale, y - 6 * scale, scale * 1.5)
            .fillCircle(x + 2 * scale, y - 6 * scale, scale * 1.5)
          draw.fillStyle(0xffecc9).fillCircle(x, y - 3 * scale, scale * 2.7)
          draw
            .fillStyle(0x241439)
            .fillCircle(x - scale, y - 4 * scale, 0.5 * scale)
            .fillCircle(x + scale, y - 4 * scale, 0.5 * scale)
          this.labels.push(
            this.add
              .text(x, y - 9 * scale, team.seat + '·' + unit.number + '  ' + unit.hp, {
                color: colors[team.color],
                font: 'bold 20px monospace',
                backgroundColor: '#221337',
                padding: { x: 4, y: 3 },
              })
              .setOrigin(0.5, 1),
          )
          if (unit === active) {
            const a = (angle * Math.PI) / 180
            draw
              .lineStyle(3, 0xffdb40)
              .lineBetween(
                x,
                y - 4 * scale,
                x + Math.cos(a) * scale * (direction === 'right' ? 13 : -13),
                y - 4 * scale - Math.sin(a) * 13 * scale,
              )
          }
        }
    }
  }
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: 1600,
    height: 900,
    backgroundColor: '#281751',
    pixelArt: true,
    scene: Arena,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false },
  })
  return {
    render: (next: SceneView) => {
      view = next
    },
    destroy: () => game.destroy(true),
  }
}
