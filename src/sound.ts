type Cue =
  | 'confirm'
  | 'ready'
  | 'turn'
  | 'move'
  | 'jump'
  | 'pass'
  | 'pistol'
  | 'rocket'
  | 'grenade'
  | 'bounce'
  | 'impact'
  | 'win'
  | 'alert'
  | 'emote'
let audio: AudioContext | undefined
function preference(key: string, fallback: boolean) {
  try {
    const value = localStorage.getItem(key)
    return value ? value === 'on' : fallback
  } catch {
    return fallback
  }
}
export const preferences = {
  sound: preference('sound', true),
  motion: preference('motion', !matchMedia('(prefers-reduced-motion: reduce)').matches),
}
const listeners = new Set<() => void>()
export function watchPreferences(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}

export function updatePreference(key: keyof typeof preferences, on: boolean) {
  preferences[key] = on
  for (const notify of listeners) notify()
  try {
    localStorage.setItem(key, on ? 'on' : 'off')
  } catch {
    /* Stockage facultatif. */
  }
  document.documentElement.dataset.motion = preferences.motion ? 'on' : 'off'
}
document.documentElement.dataset.motion = preferences.motion ? 'on' : 'off'

function unlock() {
  if (!preferences.sound || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}
window.addEventListener('pointerdown', unlock)
window.addEventListener('keydown', unlock)
document.addEventListener('click', (e) => {
  if (e.target instanceof Element && e.target.closest('button:enabled')) sound('confirm')
})

const notes: Record<Cue, number[]> = {
  confirm: [622, 932],
  ready: [392, 523, 659],
  turn: [784, 1047, 1319],
  pass: [440, 330],
  move: [122, 167],
  jump: [294, 392, 523, 784, 988],
  pistol: [740, 270, 120],
  rocket: [155, 196, 233, 311, 392, 466],
  grenade: [587, 784, 659, 392],
  bounce: [1047, 784],
  impact: [126, 92, 55],
  win: [523, 659, 784, 1047, 784, 1047, 1319, 1568],
  alert: [698, 440],
  emote: [784, 988],
}

// Motifs chiptune synthétisés, sans fichier distant.
export function sound(cue: Cue) {
  if (!preferences.sound || document.hidden) return
  if (!audio || audio.state !== 'running') return
  const synth = audio
  const speed =
    cue === 'win' ? 0.11 : cue === 'turn' ? 0.085 : cue === 'confirm' || cue === 'pistol' ? 0.03 : 0.053
  notes[cue].forEach((frequency, i) => {
    const start = synth.currentTime + speed * i
    const osc = synth.createOscillator(),
      gain = synth.createGain()
    osc.type =
      cue === 'rocket' || cue === 'impact'
        ? 'sawtooth'
        : cue === 'move' || cue === 'jump'
          ? 'triangle'
          : 'square'
    osc.frequency.setValueAtTime(frequency, start)
    if (cue === 'impact' || cue === 'pistol')
      osc.frequency.exponentialRampToValueAtTime(frequency * 0.5, start + speed)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.linearRampToValueAtTime(cue === 'confirm' ? 0.018 : 0.04, start + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + speed * 1.65)
    osc.connect(gain)
    gain.connect(synth.destination)
    osc.start(start)
    osc.stop(start + speed * 1.7)
  })
}
