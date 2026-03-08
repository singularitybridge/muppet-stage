/**
 * Cat actor behavior — body sway, breathing, tail spring physics, legs.
 *
 * This is the cat's animation "code" — improving animation means editing THIS file,
 * not the engine. Like a game object script.
 */

import { organic, expSmooth } from '@/lib/animation-utils'
import type { ActorBehavior, ActorContext, RigOutput } from '@/lib/actor-types'
import type { ScenePuppetState } from '@/lib/scene-types'

interface TailSpring {
  angle: number
  velocity: number
}

interface CatState {
  talkBlend: number
  walkBlend: number
  tailSpring: TailSpring
}

export function createCatBehavior(): ActorBehavior {
  const state: CatState = {
    talkBlend: 0,
    walkBlend: 0,
    tailSpring: { angle: 0, velocity: 0 },
  }

  return {
    tick(dt: number, t: number, puppetState: ScenePuppetState, _ctx: ActorContext): RigOutput {
      const { isTalking, isWalking } = puppetState

      // Smooth blend factors (~125ms to 63%)
      state.talkBlend = expSmooth(state.talkBlend, isTalking ? 1 : 0, 8, dt)
      state.walkBlend = expSmooth(state.walkBlend, isWalking ? 1 : 0, 8, dt)

      const talk = state.talkBlend
      const walk = state.walkBlend
      const idle = Math.max(0, 1 - talk - walk)

      const walkCycle = t / 0.32 * Math.PI * 2

      // ──── RIG (body wrapper — cascades to head/tail via DOM nesting) ────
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

      // ──── TAIL (spring dynamics — follow-through / secondary action) ────
      const spring = state.tailSpring

      const tailTargetIdle = organic(t, 0.18, 30) * 10
      const tailTargetTalk = organic(t, 0.7, 30) * 18
      const tailTargetWalk = organic(t, 0.4, 30) * 12
      const tailTarget = tailTargetIdle * idle + tailTargetTalk * talk + tailTargetWalk * walk

      const stiffness = 12 + talk * 15
      const damping = 4 - talk * 1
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

      const offset = { x: puppetState.x, y: 0 }
      const rigTransform = `rotate(${rigRot.toFixed(3)}deg) translate(${rigTx.toFixed(2)}px, ${rigTy.toFixed(2)}px)`

      // Build active states — cat behavior manages background + pose state
      const bgScene = puppetState.states?.background?.scene ?? puppetState.bgVariant
      const activeStates: Record<string, string> = {}
      if (bgScene && bgScene !== 'default') {
        activeStates['background:scene'] = bgScene
      }

      const pose = puppetState.states?.cat?.pose
      if (pose && pose !== 'default') {
        activeStates.pose = pose
      }

      return {
        transforms: {
          tail: `rotate(${spring.angle.toFixed(3)}deg)`,
          body: `scaleY(${sy.toFixed(4)}) scaleX(${sx.toFixed(4)})`,
          legs: `rotate(${legsRot.toFixed(3)}deg) translateY(${legsTy.toFixed(2)}px)`,
        },
        activeStates,
        groups: [
          {
            name: 'behind-legs',
            partIds: ['tail'],
            wrapperTransform: rigTransform,
            wrapperOrigin: '',
            pivotPartId: 'body',
            offset,
            z: 1,
          },
          {
            name: 'legs',
            partIds: ['legs'],
            wrapperTransform: '',
            wrapperOrigin: '',
            independent: true,
            offset,
            z: 2,
          },
          {
            name: 'body-group',
            partIds: ['body', 'face', 'eyes-bg', 'pupils', 'brow-left', 'brow-right'],
            wrapperTransform: rigTransform,
            wrapperOrigin: '',
            pivotPartId: 'body',
            offset,
            z: 3,
          },
        ],
      }
    },
  }
}
