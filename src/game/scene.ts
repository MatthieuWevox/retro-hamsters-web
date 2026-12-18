import Phaser from 'phaser'
import type { FxEvent, GameEvent, Physics, State } from '../../shared/contract'
import { preferences, sound } from '../sound'
import room from '../art/bureau.png'
import { GroundArt } from './ground'
import { height, viewport, shotViewport, width, TrackingCamera } from './coordinates'
import { burst, confetti, contacts, type Flight, grenadeChips, stars, trajectory } from './effects'
import { overview } from './overview'
import { drawPieces, type AimView } from './pieces'

export interface SceneView extends AimView {
  state: State
  physics?: Physics
  change?: GameEvent
  effect?: FxEvent
}

function animationName(flight: Flight | undefined, elapsed: number) {
  if (!flight) return
  const { kind, impact, damage } = flight.action
  if (elapsed < 0) return kind
  if (!impact) return
  if (kind === 'pistol' && damage.length && elapsed < 165) return 'recoil'
  if (
    (kind === 'rocket' || kind === 'grenade') &&
    flight.physics?.[kind].waveRadius &&
    elapsed < flight.physics.waveMs
  )
    return 'wave'
}

export function mount(parent: HTMLElement, initial: SceneView, onPaint: (state: State) => void) {
  let view = initial
  const tracking = new TrackingCamera()
  class Arena extends Phaser.Scene {
    private frame!: Phaser.Textures.CanvasTexture
    private ground!: GroundArt
    private current?: SceneView
    private flight?: Flight
    private painted?: State
    private motion = preferences.motion
    private narrow = false
    preload() {
      this.load.image('room', room)
    }
    create() {
      this.add.image(width / 2, height / 2, 'room').setDisplaySize(width, height)
      this.add.rectangle(width / 2, height / 2, width, height, 0x211549, 0.36)
      this.frame = this.textures.createCanvas('frame', width, height)!
      this.add.image(0, 0, 'frame').setOrigin(0)
      this.ground = new GroundArt(view.state.terrain!)
      this.game.events.once(Phaser.Core.Events.POST_RENDER, () =>
        parent.setAttribute('aria-busy', 'false'),
      )
    }

    private receive(next: SceneView, time: number) {
      const prev = this.current?.state
      this.current = next
      if (!prev || prev.revision === next.state.revision) return
      const action = next.change?.data.action
      if (action && next.state.revision === prev.revision + 1) {
        const fx = next.effect
        const detonation = action.kind === 'grenade' && action.impact && !fx
        if (!detonation) sound(action.kind)
        else if (!preferences.motion) sound('impact')
        const previousCamera = detonation ? this.flight?.overview : undefined
        this.flight = preferences.motion
          ? {
              previous: prev,
              physics: next.physics,
              action,
              fx,
              start: time,
              hit: false,
              overview: fx ? shotViewport(prev, fx.points, action.kind === 'jump') : previousCamera,
              contacts: fx && action.kind === 'grenade' ? contacts(prev.terrain!, fx) : undefined,
              chips:
                detonation && action.changedRows.length
                  ? grenadeChips(prev.terrain!, next.state.terrain!, action.changedRows)
                  : undefined,
            }
          : undefined
      } else {
        // Une arrivée en tant que spectateur ne doit pas faire disparaître un vol en cours.
        if (
          (prev.phase === 'resolving' || next.change?.type === 'presenceChanged') &&
          prev.phase === next.state.phase &&
          prev.turn?.id === next.state.turn?.id &&
          prev.resolutionUntil === next.state.resolutionUntil
        )
          return
        this.flight = undefined
        if (next.state.result && !prev.result) sound('win')
        else if (next.state.phase === 'paused') sound('alert')
        else if (next.state.turn?.id !== prev.turn?.id) sound('turn')
      }
    }

    update(time: number) {
      const narrow = view.charge !== undefined && parent.clientWidth < 740
      if (!preferences.motion && !this.motion && this.current === view && narrow === this.narrow) return
      this.narrow = narrow
      this.motion = preferences.motion
      if (!this.motion) this.flight = undefined
      if (this.current !== view) this.receive(view, time)
      // Une nouvelle charge peut commencer avant la fin du saut déjà validé.
      if (view.charge !== undefined && this.flight?.action.kind === 'jump') this.flight = undefined
      const { state, focus } = view
      let visible = state
      const elapsed = this.flight
        ? time - this.flight.start - (this.flight.fx?.durationMs ?? 0)
        : Infinity
      if (this.flight) {
        if (elapsed < 0) {
          visible = this.flight.previous
          for (const contact of this.flight.contacts ?? []) {
            if (!contact.heard && time - this.flight.start >= contact.ms) {
              contact.heard = true
              sound('bounce')
            }
          }
        } else if (!this.flight.hit && this.flight.action.impact) {
          this.flight.hit = true
          sound('impact')
        }
        if (elapsed > 690) this.flight = undefined
      }
      const animation = animationName(this.flight, elapsed)
      if (animation !== parent.dataset.animation) {
        if (animation) parent.dataset.animation = animation
        else delete parent.dataset.animation
      }
      const c = this.frame.context
      c.imageSmoothingEnabled = false
      c.clearRect(0, 0, width, height)
      const t = preferences.motion ? time : 0
      stars(c, t)
      const jump = this.flight?.action.kind === 'jump'
      const target =
        focus === 'active' && this.flight?.overview && (!jump || elapsed < 0)
          ? this.flight.overview
          : viewport(visible, focus, jump && elapsed < 0 ? this.flight?.fx?.points : undefined)
      const camera = { ...tracking.frame(target, time, this.motion) }
      if (
        (this.flight?.action.kind === 'rocket' || this.flight?.action.kind === 'grenade') &&
        elapsed >= 0 &&
        elapsed < 250 &&
        this.flight.action.impact
      ) {
        camera.dy += Math.round(Math.sin(time * 0.13) * 5 * (1 - elapsed / 250))
      }
      this.ground.paint(visible.terrain!)
      c.drawImage(
        this.ground.image,
        camera.dx,
        camera.dy,
        Math.round(visible.terrain!.width * camera.size),
        Math.round(visible.terrain!.height * camera.size),
      )
      const charge = drawPieces(c, camera, visible, t, this.flight, view, this.ground.surface, narrow)
      if (parent.dataset.charge !== charge?.toString()) {
        if (charge === undefined) delete parent.dataset.charge
        else parent.dataset.charge = String(charge)
      }
      if (focus !== 'all' && !state.result) overview(c, visible, camera)
      if (this.flight) {
        trajectory(c, camera, this.flight, time)
        burst(c, camera, this.flight, elapsed)
      }
      if (state.result && preferences.motion) confetti(c, t)
      // Ne signaler que les changements d'instantané. L'interface n'a pas à réagir
      // à chacune des images intermédiaires de la trajectoire.
      if (this.painted !== visible) {
        this.painted = visible
        onPaint(visible)
      }
    }
  }
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width,
    height,
    backgroundColor: '#221137',
    pixelArt: true,
    scene: Arena,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    fps: { target: 60, limit: 60 },
  })
  return {
    camera: () => tracking.current,
    render: (next: SceneView) => {
      view = next
    },
    destroy: () => game.destroy(true),
  }
}
