/**
 * Mouse actor behavior — idle bobbing, position offset, action state forwarding.
 * Video animations (drink, drive) are handled via state overrides that swap
 * the body asset to an mp4 file.
 */

import type { ActorBehavior, ActorContext, RigOutput } from '@/lib/actor-types'
import type { ScenePuppetState } from '@/lib/scene-types'

export function createMouseBehavior(): ActorBehavior {
  return {
    tick(_dt: number, t: number, puppetState: ScenePuppetState, _ctx: ActorContext): RigOutput {
      // Gentle idle bobbing
      const bobY = Math.sin(t * 1.2) * 1.5
      const bobRot = Math.sin(t * 0.8 + 0.5) * 0.8

      // Forward mouse action state from puppet state
      const actionState = puppetState.states?.mouse?.action
      const activeStates: Record<string, string> = {}
      if (actionState && actionState !== 'idle') {
        activeStates.action = actionState
      }

      // Read position from targeted moveTo
      const pos = puppetState.positions?.mouse || { x: 0, y: 0 }

      return {
        transforms: {
          'mouse-body': `translateY(${bobY.toFixed(2)}px) rotate(${bobRot.toFixed(3)}deg)`,
        },
        activeStates,
        groups: [{
          name: 'mouse-group',
          partIds: ['mouse-body'],
          wrapperTransform: '',
          wrapperOrigin: '50% 85%',
          offset: { x: pos.x, y: pos.y },
          z: 5,
        }],
      }
    },
  }
}
