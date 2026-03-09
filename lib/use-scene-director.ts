'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { PHONEME_TO_MOUTH, type ScenePuppetState, type CameraState } from '@/lib/scene-types'

const ZOOM_PRESETS: Record<string, number> = {
  wide: 1.3,
  medium: 1.8,
  close: 2.5,
}

export type SceneAction =
  | { type: 'moveTo'; target?: string; x: number; y?: number; ms: number }
  | { type: 'say'; text: string }
  | { type: 'wait'; ms: number }
  | { type: 'setState'; target: string; group: string; value: string }
  | { type: 'playSequence'; target: string; group: string; value: string; ms: number }
  | { type: 'camera'; mode: 'fullFrame'; ms?: number }
  | { type: 'camera'; mode: 'lookAt'; target: string; zoom?: number | 'wide' | 'medium' | 'close'; follow?: boolean; ms?: number }
  | { type: 'bgMusic'; src: string; volume?: number }
  | { type: 'stopMusic'; fadeMs?: number }
  // Legacy aliases — kept for backward compat with existing scripts
  | { type: 'emotion'; value: string }
  | { type: 'background'; value: string }

interface Phoneme { start: number; end: number; value: string; open: number }

const DEFAULT_CAMERA: CameraState = {
  mode: 'fullFrame',
  zoom: 1,
  follow: false,
  transitionMs: 500,
}

const INITIAL: ScenePuppetState = {
  x: 0,
  emotion: 'neutral',
  mouthShape: '',
  bgVariant: 'default',
  isWalking: false,
  isTalking: false,
  spokenText: '',
  states: {},
  positions: {},
  movingActors: {},
  camera: DEFAULT_CAMERA,
}

function eio(t: number) { return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t }
function lerp(a: number, b: number, t: number) { return a + (b - a) * t }
function sleep(ms: number) { return new Promise<void>(r => setTimeout(r, ms)) }

export function useSceneDirector(script: SceneAction[], enabled = true) {
  const [state, setState] = useState<ScenePuppetState>(INITIAL)
  const ref = useRef<ScenePuppetState>(INITIAL)
  const dead = useRef(false)
  const bgAudio = useRef<HTMLAudioElement | null>(null)

  const set = useCallback((up: (s: ScenePuppetState) => ScenePuppetState) => {
    setState(prev => { const next = up(prev); ref.current = next; return next })
  }, [])

  const tween = useCallback((ms: number, fn: (t: number) => void) =>
    new Promise<void>(resolve => {
      const t0 = performance.now()
      const tick = () => {
        if (dead.current) { resolve(); return }
        const t = Math.min((performance.now() - t0) / ms, 1)
        fn(eio(t))
        t < 1 ? requestAnimationFrame(tick) : resolve()
      }
      requestAnimationFrame(tick)
    }), [])

  useEffect(() => {
    if (!enabled) return
    dead.current = false
    set(() => INITIAL)
    ref.current = INITIAL

    const run = async (action: SceneAction): Promise<void> => {
      if (dead.current) return

      switch (action.type) {
        case 'moveTo': {
          if (action.target) {
            // Targeted moveTo — moves a specific actor via positions store
            const pos0 = ref.current.positions[action.target] || { x: 0, y: 0 }
            const targetY = action.y ?? pos0.y
            set(p => ({ ...p, movingActors: { ...p.movingActors, [action.target!]: true } }))
            await tween(action.ms, t => {
              set(p => ({
                ...p,
                positions: {
                  ...p.positions,
                  [action.target!]: {
                    x: lerp(pos0.x, action.x, t),
                    y: lerp(pos0.y, targetY, t),
                  },
                },
              }))
            })
            set(p => ({ ...p, movingActors: { ...p.movingActors, [action.target!]: false } }))
          } else {
            // Legacy moveTo — moves the main character via puppetState.x
            const x0 = ref.current.x
            set(p => ({ ...p, isWalking: true, movingActors: { ...p.movingActors, _main: true } }))
            await tween(action.ms, t => {
              set(p => ({ ...p, x: lerp(x0, action.x, t) }))
            })
            set(p => ({ ...p, isWalking: false, movingActors: { ...p.movingActors, _main: false } }))
          }
          break
        }

        case 'setState':
          set(p => ({
            ...p,
            states: {
              ...p.states,
              [action.target]: {
                ...p.states[action.target],
                [action.group]: action.value,
              },
            },
          }))
          break

        case 'playSequence':
          // Set state (triggers video asset swap), wait for duration, reset to idle
          set(p => ({
            ...p,
            states: {
              ...p.states,
              [action.target]: {
                ...p.states[action.target],
                [action.group]: action.value,
              },
            },
          }))
          await sleep(action.ms)
          set(p => ({
            ...p,
            states: {
              ...p.states,
              [action.target]: {
                ...p.states[action.target],
                [action.group]: 'idle',
              },
            },
          }))
          break

        case 'camera': {
          if (action.mode === 'fullFrame') {
            set(p => ({
              ...p,
              camera: { mode: 'fullFrame', zoom: 1, follow: false, transitionMs: action.ms ?? 500 },
            }))
          } else {
            const rawZoom = action.zoom ?? 'medium'
            const zoom = typeof rawZoom === 'string' ? (ZOOM_PRESETS[rawZoom] ?? 1.8) : rawZoom
            set(p => ({
              ...p,
              camera: {
                mode: 'lookAt',
                target: action.target,
                zoom,
                follow: action.follow ?? true,
                transitionMs: action.ms ?? 600,
              },
            }))
          }
          break
        }

        // Legacy aliases
        case 'emotion':
          set(p => ({
            ...p,
            emotion: action.value,
            states: {
              ...p.states,
              'cat.head': { ...p.states['cat.head'], expression: action.value },
            },
          }))
          break

        case 'background':
          set(p => ({
            ...p,
            bgVariant: action.value,
            states: {
              ...p.states,
              background: { ...p.states.background, scene: action.value },
            },
          }))
          break

        case 'say': {
          let phonemes: Phoneme[] = []
          let blobUrl = ''

          try {
            const res = await fetch('/api/speak', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: action.text }),
            })
            const data = await res.json()
            if (data.error) throw new Error(data.error)

            const bytes = Uint8Array.from(atob(data.audio), c => c.charCodeAt(0))
            const blob = new Blob([bytes], { type: 'audio/mpeg' })
            blobUrl = URL.createObjectURL(blob)
            phonemes = data.phonemes
          } catch (e) {
            console.warn('[say] API error — falling back to mouth cycling:', e)
          }

          set(p => ({ ...p, isTalking: true, spokenText: action.text }))
          const timers: ReturnType<typeof setTimeout>[] = []

          if (blobUrl && phonemes.length > 0) {
            const audio = new Audio(blobUrl)
            audio.play().catch(console.warn)

            phonemes.forEach(cue => {
              const mouth = PHONEME_TO_MOUTH[cue.value] ?? ''
              timers.push(setTimeout(() => {
                if (!dead.current) set(p => ({ ...p, mouthShape: mouth }))
              }, cue.start * 1000))
            })

            const lastCue = phonemes.at(-1)!
            await new Promise<void>(resolve => {
              audio.onended = () => resolve()
              audio.onerror = () => resolve()
              timers.push(setTimeout(resolve, (lastCue.end + 0.3) * 1000))
            })

            URL.revokeObjectURL(blobUrl)
          } else {
            const shapes = ['', 'D', 'E', 'D', 'H', 'E', 'D', '']
            const t0 = performance.now()
            await new Promise<void>(resolve => {
              const animate = () => {
                if (dead.current) { resolve(); return }
                const t = (performance.now() - t0) / 1000
                if (t > 4) { resolve(); return }
                const idx = Math.floor(t * 8) % shapes.length
                set(p => p.isTalking ? { ...p, mouthShape: shapes[idx] } : p)
                requestAnimationFrame(animate)
              }
              requestAnimationFrame(animate)
            })
          }

          timers.forEach(clearTimeout)
          set(p => ({ ...p, isTalking: false, mouthShape: '', spokenText: '' }))
          break
        }

        case 'bgMusic': {
          // Stop any existing bg music
          if (bgAudio.current) {
            bgAudio.current.pause()
            bgAudio.current = null
          }
          const music = new Audio(action.src)
          music.loop = true
          music.volume = action.volume ?? 0.15
          music.play().catch(console.warn)
          bgAudio.current = music
          break
        }

        case 'stopMusic': {
          const audio = bgAudio.current
          if (audio) {
            const fadeMs = action.fadeMs ?? 1000
            const steps = 20
            const stepMs = fadeMs / steps
            const volStep = audio.volume / steps
            for (let i = 0; i < steps; i++) {
              await sleep(stepMs)
              if (dead.current) break
              audio.volume = Math.max(0, audio.volume - volStep)
            }
            audio.pause()
            bgAudio.current = null
          }
          break
        }

        case 'wait':
          await sleep(action.ms)
          break
      }
    }

    let active = true
    ;(async () => {
      for (const action of script) {
        if (!active || dead.current) break
        await run(action)
      }
    })()

    return () => {
      active = false
      dead.current = true
      // Clean up bg music on unmount
      if (bgAudio.current) {
        bgAudio.current.pause()
        bgAudio.current = null
      }
    }
  }, [script, tween, set, enabled])

  return state
}
