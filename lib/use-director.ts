'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

export type Emotion = 'neutral' | 'happy' | 'surprised' | 'thinking' | 'excited'

export interface PuppetState {
  x: number
  mouthOpen: number
  lookDir: { x: number; y: number }
  headTilt: number
  emotion: Emotion
  isWalking: boolean
  isTalking: boolean
  spokenText: string
}

export type Action =
  | { type: 'moveTo';      x: number; ms: number }
  | { type: 'lookAt';      stageX: number; stageY: number; eyeStageY: number; ms: number }
  | { type: 'lookForward'; ms: number }
  | { type: 'say';         text: string }
  | { type: 'emotion';     value: Emotion }
  | { type: 'wait';        ms: number }

interface Phoneme { start: number; end: number; open: number }

const INITIAL: PuppetState = {
  x: 60, mouthOpen: 0, lookDir: { x: 0, y: 0 },
  headTilt: 0, emotion: 'neutral', isWalking: false, isTalking: false, spokenText: '',
}

function eio(t: number) { return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t }
function lerp(a: number, b: number, t: number) { return a + (b - a) * t }
function sleep(ms: number) { return new Promise<void>(r => setTimeout(r, ms)) }

export function useDirector(script: Action[], stageWidth = 960, enabled = true) {
  const [state, setState] = useState<PuppetState>(INITIAL)
  const ref  = useRef<PuppetState>(INITIAL)
  const dead = useRef(false)

  const set = useCallback((up: (s: PuppetState) => PuppetState) => {
    setState(prev => { const next = up(prev); ref.current = next; return next })
  }, [])

  const tween = useCallback((ms: number, fn: (t: number, elapsed: number) => void) =>
    new Promise<void>(resolve => {
      const t0 = performance.now()
      const tick = () => {
        if (dead.current) { resolve(); return }
        const e = performance.now() - t0
        const t = Math.min(e / ms, 1)
        fn(eio(t), e)
        t < 1 ? requestAnimationFrame(tick) : resolve()
      }
      requestAnimationFrame(tick)
    }), [])

  useEffect(() => {
    if (!enabled) return
    dead.current = false
    // Reset state when script changes
    set(() => INITIAL)
    ref.current = INITIAL

    const run = async (action: Action): Promise<void> => {
      if (dead.current) return
      const s = ref.current

      switch (action.type) {

        case 'moveTo': {
          const x0 = s.x
          set(p => ({ ...p, isWalking: true }))
          await tween(action.ms, (t, e) => {
            set(p => ({ ...p, x: lerp(x0, action.x, t) }))
          })
          set(p => ({ ...p, isWalking: false }))
          break
        }

        case 'lookAt': {
          const { stageX, stageY, eyeStageY } = action
          const charCx  = ref.current.x + 100
          const dx = stageX - charCx
          const dy = stageY - eyeStageY
          const toDirX  = Math.max(-1, Math.min(1, dx / (stageWidth * 0.45)))
          const toDirY  = Math.max(-0.8, Math.min(0.8, dy / 180))
          const toTilt  = Math.max(-18, Math.min(18, (dx / stageWidth) * 24))
          const fd = s.lookDir, ft = s.headTilt
          await tween(action.ms, t => {
            set(p => ({
              ...p,
              lookDir: { x: lerp(fd.x, toDirX, t), y: lerp(fd.y, toDirY, t) },
              headTilt: lerp(ft, toTilt, t),
            }))
          })
          break
        }

        case 'lookForward': {
          const fd = s.lookDir, ft = s.headTilt
          await tween(action.ms, t => {
            set(p => ({
              ...p,
              lookDir: { x: lerp(fd.x, 0, t), y: lerp(fd.y, 0, t) },
              headTilt: lerp(ft, 0, t),
            }))
          })
          break
        }

        case 'say': {
          // ── Fetch audio + phonemes from API ──────────────────────────────
          let phonemes: Phoneme[] = []
          let blobUrl = ''

          try {
            const res  = await fetch('/api/speak', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: action.text }),
            })
            const data = await res.json() as { audio: string; phonemes: Phoneme[]; error?: string }

            if (data.error) throw new Error(data.error)

            // Convert base64 → Blob URL
            const bytes = Uint8Array.from(atob(data.audio), c => c.charCodeAt(0))
            const blob  = new Blob([bytes], { type: 'audio/mpeg' })
            blobUrl     = URL.createObjectURL(blob)
            phonemes    = data.phonemes
          } catch (e) {
            console.warn('[say] API error — falling back to sin-wave mouth:', e)
          }

          // ── Play audio + drive mouth from phonemes ────────────────────────
          set(p => ({ ...p, isTalking: true, spokenText: action.text }))

          const timers: ReturnType<typeof setTimeout>[] = []

          if (blobUrl && phonemes.length > 0) {
            // Real lip sync: schedule each cue
            const audio = new Audio(blobUrl)
            audio.play().catch(console.warn)

            phonemes.forEach(cue => {
              timers.push(setTimeout(() => {
                if (!dead.current) set(p => ({ ...p, mouthOpen: cue.open }))
              }, cue.start * 1000))
            })

            const lastCue = phonemes.at(-1)!
            await new Promise<void>(resolve => {
              audio.onended = () => resolve()
              audio.onerror = () => resolve()
              // Safety timeout in case audio event never fires
              timers.push(setTimeout(resolve, (lastCue.end + 0.3) * 1000))
            })

            URL.revokeObjectURL(blobUrl)

          } else {
            // Fallback: sin-wave mouth for 4 seconds
            const t0 = performance.now()
            await new Promise<void>(resolve => {
              const animate = () => {
                if (dead.current) { resolve(); return }
                const t = (performance.now() - t0) / 1000
                if (t > 4) { resolve(); return }
                const raw = Math.sin(t * 11) * 0.38 + Math.sin(t * 7.1) * 0.28 + Math.cos(t * 14) * 0.12 + 0.22
                set(p => p.isTalking ? { ...p, mouthOpen: Math.max(0, Math.min(1, raw)) } : p)
                requestAnimationFrame(animate)
              }
              requestAnimationFrame(animate)
            })
          }

          timers.forEach(clearTimeout)
          set(p => ({ ...p, isTalking: false, mouthOpen: 0, spokenText: '' }))
          break
        }

        case 'emotion':
          set(p => ({ ...p, emotion: action.value }))
          break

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
    }
  }, [script, tween, set, stageWidth, enabled])

  return state
}
