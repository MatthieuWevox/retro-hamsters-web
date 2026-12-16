import { useCallback, useLayoutEffect, useRef } from 'react'

type Limits = { minPower: number; maxPower: number }
type Source = 'Space' | 'Enter' | number // Les nombres sont les identifiants de pointeur.
const fullChargeMs = 1500

export function shotPower({ minPower, maxPower }: Limits, elapsedMs: number) {
  const ratio = Math.min(1, Math.max(0, elapsedMs / fullChargeMs))
  return Math.round(minPower + (maxPower - minPower) * ratio)
}

interface Shot {
  enabled: boolean
  connected: boolean
  limits?: Limits
  display: (power?: number) => void
  fire: (power?: number) => void
}

// Seul l’appui initial peut déclencher le tir. Un second doigt, une répétition
// clavier ou un relâchement après annulation ne doivent rien envoyer.
export function useShot({ enabled, connected, limits, display, fire }: Shot) {
  const hold = useRef<{ source: Source; start: number; frame?: number }>(undefined)
  const cancel = useCallback(
    (source?: Source) => {
      const current = hold.current
      if (!current || (source !== undefined && current.source !== source)) return
      hold.current = undefined
      if (current.frame !== undefined) cancelAnimationFrame(current.frame)
      display()
    },
    [display],
  )

  useLayoutEffect(() => {
    if (!enabled) return
    const reset = () => cancel()
    const hide = () => {
      if (document.hidden) reset()
    }
    function focus(event: FocusEvent) {
      if (event.target instanceof Element && event.target.closest('dialog, form')) reset()
    }
    window.addEventListener('blur', reset)
    window.addEventListener('pagehide', reset)
    document.addEventListener('visibilitychange', hide)
    document.addEventListener('focusin', focus)
    return () => {
      reset()
      window.removeEventListener('blur', reset)
      window.removeEventListener('pagehide', reset)
      document.removeEventListener('visibilitychange', hide)
      document.removeEventListener('focusin', focus)
    }
  }, [enabled, connected, cancel])

  function press(source: Source) {
    if (!enabled || hold.current) return
    if (!limits) return fire()
    const start = performance.now()
    hold.current = { source, start }
    function draw(range: Limits) {
      if (!hold.current) return
      const power = shotPower(range, performance.now() - start)
      display(power)
      if (power < range.maxPower) hold.current.frame = requestAnimationFrame(() => draw(range))
    }
    draw(limits)
  }

  function release(source: Source) {
    if (hold.current?.source !== source || !limits) return
    // Recalculer à l'instant du relâchement, même entre deux images ou si
    // la dernière image rendue date de plusieurs centaines de millisecondes.
    const power = shotPower(limits, performance.now() - hold.current.start)
    cancel()
    if (enabled && !document.hidden && !document.querySelector('dialog[open]')) fire(power)
  }

  return { press, release, cancel }
}
