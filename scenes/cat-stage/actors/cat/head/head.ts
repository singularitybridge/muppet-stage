/**
 * Head actor behavior — head tracking, bob, expression/gaze/mouth state management.
 *
 * This actor's animation code. Improving how the head moves means editing THIS file.
 */

import { organic, expSmooth } from '@/lib/animation-utils'
import type { ActorBehavior, ActorContext, RigOutput, ActionDeclaration } from '@/lib/actor-types'
import type { ScenePuppetState } from '@/lib/scene-types'

interface HeadState {
  talkBlend: number
  walkBlend: number
  pupilX: number
  pupilY: number
  browLeftY: number
  browRightY: number
  browLeftRot: number
  browRightRot: number
}

/** Rhubarb phonemes → mouth state keys */
const PHONEME_TO_MOUTH: Record<string, string> = {
  A: 'A',   // wide open "ah" → ahh mouth
  B: 'B',   // lips together (m, b, p) → mmm mouth
  C: 'D',   // relaxed open → D (small open)
  D: 'E',   // tongue up (d, n, t, l) → E (wide grin)
  E: 'D',   // ee sound → D
  F: 'F',   // teeth on lip (f, v) → fff mouth
  G: 'E',   // back of throat (k, g) → E
  H: 'H',   // rounded (w, oo) → H
  X: '',    // silence → closed
}

export function createHeadBehavior(): ActorBehavior {
  const state: HeadState = {
    talkBlend: 0,
    walkBlend: 0,
    pupilX: 0,
    pupilY: 0,
    browLeftY: 0,
    browRightY: 0,
    browLeftRot: 0,
    browRightRot: 0,
  }

  return {
    tick(dt: number, t: number, puppetState: ScenePuppetState, _ctx: ActorContext): RigOutput {
      const { isTalking, isWalking } = puppetState

      state.talkBlend = expSmooth(state.talkBlend, isTalking ? 1 : 0, 8, dt)
      state.walkBlend = expSmooth(state.walkBlend, isWalking ? 1 : 0, 8, dt)

      const talk = state.talkBlend
      const walk = state.walkBlend
      const idle = Math.max(0, 1 - talk - walk)

      const walkCycle = t / 0.32 * Math.PI * 2

      // ──── HEAD (additive to parent rig — overlapping action) ────
      const headRotIdle = organic(t, 0.12, 20) * -1.5  // counter-sway
      const headRotTalk = organic(t, 0.8, 10) * 1.3
      const headRotWalk = -2 * Math.sin(walkCycle + 0.3)
      const headRot = headRotIdle * idle + headRotTalk * talk + headRotWalk * walk

      const headTyIdle = organic(t, 0.15, 22) * -0.5
      const headTyTalk = organic(t, 0.9, 12) * -1.8
      const headTyWalk = -2 * Math.abs(Math.sin(walkCycle + 0.15))
      const headTy = headTyIdle * idle + headTyTalk * talk + headTyWalk * walk

      const headTransform = `rotate(${headRot.toFixed(3)}deg) translateY(${headTy.toFixed(2)}px)`

      // Build active states — read from generic states store with legacy fallback
      const headStates = puppetState.states?.['cat.head']
      const activeStates: Record<string, string> = {}

      const expression = headStates?.expression ?? puppetState.emotion
      if (expression && expression !== 'neutral') {
        activeStates.expression = expression
      }

      const gaze = headStates?.gaze
      if (gaze && gaze !== 'center') {
        activeStates.gaze = gaze
      }

      const mouth = headStates?.mouth ?? puppetState.mouthShape
      if (mouth) {
        activeStates.mouth = mouth
      }

      // ──── PUPIL MOVEMENT (organic drift + gaze-driven offset) ────
      const gazeOffsets: Record<string, [number, number]> = {
        center: [0, 0],
        right:  [2, 0],
        up:     [0, -1.5],
        down:   [0, 1.5],
      }
      const [gazeTargetX, gazeTargetY] = gazeOffsets[gaze || 'center'] || [0, 0]

      // Subtle organic eye wander — pupils are never perfectly still
      const pupilDriftX = organic(t, 0.07, 60) * 1.5
      const pupilDriftY = organic(t, 0.05, 65) * 0.8

      const pupilTargetX = gazeTargetX + pupilDriftX * idle
      const pupilTargetY = gazeTargetY + pupilDriftY * idle

      state.pupilX = expSmooth(state.pupilX, pupilTargetX, 6, dt)
      state.pupilY = expSmooth(state.pupilY, pupilTargetY, 6, dt)

      const pupilTransform = `${headTransform} translate(${state.pupilX.toFixed(2)}px, ${state.pupilY.toFixed(2)}px)`

      // ──── EYEBROW ANIMATION (expression-driven) ────
      const browTargets: Record<string, { lY: number; rY: number; lRot: number; rRot: number }> = {
        neutral:   { lY: 0,    rY: 0,    lRot: 0,   rRot: 0 },
        happy:     { lY: -1,   rY: -1,   lRot: 0,   rRot: 0 },
        angry:     { lY: 2,    rY: 2,    lRot: 8,   rRot: -8 },
        bored:     { lY: 1.5,  rY: 1.5,  lRot: -3,  rRot: 3 },
        surprised: { lY: -3.5, rY: -3.5, lRot: 0,   rRot: 0 },
        smug:      { lY: -1,   rY: 1,    lRot: -4,  rRot: 0 },
        content:   { lY: 0.5,  rY: 0.5,  lRot: 0,   rRot: 0 },
      }
      const bt = browTargets[expression || 'neutral'] || browTargets.neutral

      // Add subtle organic brow micro-movement
      const browDrift = organic(t, 0.06, 70) * 0.4 * idle

      state.browLeftY = expSmooth(state.browLeftY, bt.lY + browDrift, 5, dt)
      state.browRightY = expSmooth(state.browRightY, bt.rY + browDrift, 5, dt)
      state.browLeftRot = expSmooth(state.browLeftRot, bt.lRot, 5, dt)
      state.browRightRot = expSmooth(state.browRightRot, bt.rRot, 5, dt)

      const browLeftTransform = `${headTransform} translateY(${state.browLeftY.toFixed(2)}px) rotate(${state.browLeftRot.toFixed(2)}deg)`
      const browRightTransform = `${headTransform} translateY(${state.browRightY.toFixed(2)}px) rotate(${state.browRightRot.toFixed(2)}deg)`

      return {
        transforms: {
          face: headTransform,
          'eyes-bg': headTransform,
          pupils: pupilTransform,
          'brow-left': browLeftTransform,
          'brow-right': browRightTransform,
        },
        activeStates,
      }
    },

    getStates() {
      return [
        {
          group: 'expression',
          options: ['neutral', 'happy', 'angry', 'bored', 'surprised', 'smug', 'content'],
        },
        {
          group: 'gaze',
          options: ['center', 'up', 'down', 'right'],
        },
        {
          group: 'mouth',
          options: ['closed', 'A', 'B', 'D', 'E', 'F', 'H'],
        },
      ]
    },

    getActions(): ActionDeclaration[] {
      return [
        {
          name: 'setState',
          description: 'Set a state group to a specific value',
          params: {
            group: { type: 'string', enum: ['expression', 'gaze', 'mouth'] },
            value: { type: 'string' },
          },
        },
        {
          name: 'nod',
          description: 'Nod the head up and down',
          params: {
            speed: { type: 'string', enum: ['slow', 'normal', 'fast'], default: 'normal' },
          },
        },
        {
          name: 'shake',
          description: 'Shake the head side to side',
          params: {
            speed: { type: 'string', enum: ['slow', 'normal', 'fast'], default: 'normal' },
          },
        },
      ]
    },
  }
}

export { PHONEME_TO_MOUTH }
