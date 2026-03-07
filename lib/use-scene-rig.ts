'use client'

import { useRef, useEffect, useState } from 'react'
import type { ScenePuppetState } from './scene-types'

// Per-part CSS transforms computed by the rig each frame
export interface RigTransforms {
  rig: string       // body-group wrapper (sway cascades to head/tail via DOM nesting)
  head: string      // head local transform (additive to rig)
  tail: string      // tail local transform (spring physics, additive to rig)
  legs: string      // legs transform (independent, grounded)
  bodyImg: string   // body image transform (breathing scale)
}

interface TailSpring {
  angle: number
  velocity: number
}

// Layered sine waves at incommensurate frequencies → organic, never-repeating motion.
// Ratios ~√3 and ~√5.8 ensure the combined signal doesn't repeat for thousands of seconds.
function organic(t: number, freq: number, offset: number = 0): number {
  const w = freq * Math.PI * 2
  return (
    Math.sin(t * w + offset) +
    0.3 * Math.sin(t * w * 1.7321 + offset + 1.3) +
    0.15 * Math.sin(t * w * 2.4142 + offset + 4.7)
  ) / 1.45  // normalize to approx [-1, 1]
}

// Frame-rate independent exponential smoothing
function expSmooth(current: number, target: number, speed: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-speed * dt))
}

export function useSceneRig(puppetState: ScenePuppetState): RigTransforms {
  const [transforms, setTransforms] = useState<RigTransforms>({
    rig: '', head: '', tail: '', legs: '', bodyImg: '',
  })

  // Refs that persist across frames
  const stateRef = useRef(puppetState)
  stateRef.current = puppetState

  const tailSpring = useRef<TailSpring>({ angle: 0, velocity: 0 })
  const prevTimeRef = useRef(0)
  const frameRef = useRef(0)

  // Smoothed blend factors for state transitions
  const talkBlend = useRef(0)
  const walkBlend = useRef(0)

  useEffect(() => {
    let active = true

    const animate = (now: number) => {
      if (!active) return

      const t = now / 1000
      const dt = prevTimeRef.current ? Math.min((now - prevTimeRef.current) / 1000, 0.05) : 0.016
      prevTimeRef.current = now

      const { isTalking, isWalking } = stateRef.current

      // Smooth blend factors (exponential smoothing, ~125ms to 63%)
      talkBlend.current = expSmooth(talkBlend.current, isTalking ? 1 : 0, 8, dt)
      walkBlend.current = expSmooth(walkBlend.current, isWalking ? 1 : 0, 8, dt)

      const talk = talkBlend.current
      const walk = walkBlend.current
      const idle = Math.max(0, 1 - talk - walk)

      // Walk phase (synced step cycle)
      const walkCycle = t / 0.32 * Math.PI * 2

      // ──── RIG (body wrapper — cascades to head/tail) ────
      const rigRotIdle = organic(t, 0.14, 0) * 1.8
      const rigRotTalk = organic(t, 0.55, 0) * 1.2
      const rigRotWalk = 1.5 * Math.sin(walkCycle * 0.5)
      const rigRot = rigRotIdle * idle + rigRotTalk * talk + rigRotWalk * walk

      const rigTyIdle = organic(t, 0.18, 3) * 0.6
      const rigTyTalk = organic(t, 0.7, 2) * -1.5
      const rigTyWalk = -5 * Math.abs(Math.sin(walkCycle))
      const rigTy = rigTyIdle * idle + rigTyTalk * talk + rigTyWalk * walk

      const rigTxIdle = organic(t, 0.1, 7) * 0.4
      const rigTxTalk = organic(t, 0.35, 5) * 0.5
      const rigTx = rigTxIdle * idle + rigTxTalk * talk

      // ──── HEAD (additive to rig — overlapping action) ────
      const headRotIdle = organic(t, 0.12, 20) * -1.5  // counter-sway
      const headRotTalk = organic(t, 1.4, 10) * 2.8
      const headRotWalk = -2 * Math.sin(walkCycle + 0.3)
      const headRot = headRotIdle * idle + headRotTalk * talk + headRotWalk * walk

      const headTyIdle = organic(t, 0.15, 22) * -0.5
      const headTyTalk = organic(t, 1.6, 12) * -3.5
      const headTyWalk = -2 * Math.abs(Math.sin(walkCycle + 0.15))
      const headTy = headTyIdle * idle + headTyTalk * talk + headTyWalk * walk

      // ──── TAIL (spring dynamics — follow-through / secondary action) ────
      const spring = tailSpring.current

      const tailTargetIdle = organic(t, 0.18, 30) * 10
      const tailTargetTalk = organic(t, 0.7, 30) * 18
      const tailTargetWalk = organic(t, 0.4, 30) * 12
      const tailTarget = tailTargetIdle * idle + tailTargetTalk * talk + tailTargetWalk * walk

      const stiffness = 12 + talk * 15  // stiffer when talking (snappier wag)
      const damping = 4 - talk * 1      // less damping when talking (more bounce)
      const force = -stiffness * (spring.angle - tailTarget) - damping * spring.velocity
      spring.velocity = Math.max(-200, Math.min(200, spring.velocity + force * dt))
      spring.angle += spring.velocity * dt

      // ──── BODY IMAGE (breathing / squash-stretch) ────
      const breathIdle = organic(t, 0.13, 40)
      const squashWalk = Math.sin(walkCycle)
      const syIdle = 1 + breathIdle * 0.008
      const sxIdle = 1 - breathIdle * 0.004
      const syWalk = 1 + squashWalk * 0.03
      const sxWalk = 1 - squashWalk * 0.02
      const sy = syIdle * (idle + talk) + syWalk * walk
      const sx = sxIdle * (idle + talk) + sxWalk * walk

      // ──── LEGS (grounded — independent of rig) ────
      const legsRotIdle = organic(t, 0.08, 50) * 0.3
      const legsRotWalk = 3 * Math.sin(walkCycle)
      const legsRot = legsRotIdle * idle + legsRotIdle * talk + legsRotWalk * walk

      const legsTyWalk = -3 * Math.abs(Math.sin(walkCycle * 2))
      const legsTy = legsTyWalk * walk

      setTransforms({
        rig: `rotate(${rigRot.toFixed(3)}deg) translate(${rigTx.toFixed(2)}px, ${rigTy.toFixed(2)}px)`,
        head: `rotate(${headRot.toFixed(3)}deg) translateY(${headTy.toFixed(2)}px)`,
        tail: `rotate(${spring.angle.toFixed(3)}deg)`,
        legs: `rotate(${legsRot.toFixed(3)}deg) translateY(${legsTy.toFixed(2)}px)`,
        bodyImg: `scaleY(${sy.toFixed(4)}) scaleX(${sx.toFixed(4)})`,
      })

      frameRef.current = requestAnimationFrame(animate)
    }

    frameRef.current = requestAnimationFrame(animate)

    return () => {
      active = false
      cancelAnimationFrame(frameRef.current)
    }
  }, [])  // run once — reads state from ref

  return transforms
}
