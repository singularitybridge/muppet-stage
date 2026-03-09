/**
 * Dynamic director prompt generation from scene manifests.
 * Reads actor.json / part.json files to discover available states and actions,
 * then generates a system prompt that tells the AI director what it can control.
 */

import { readFile } from 'fs/promises'
import { join } from 'path'
import type { SceneManifest, ActorManifest, PartManifest } from './actor-types'

interface StateInfo {
  nodePath: string
  group: string
  options: string[]
  /** Options that have loop: true on their video assets */
  loopOptions: string[]
}

interface ActionInfo {
  nodePath: string
  name: string
  description?: string
  params?: Record<string, { type: string; enum?: string[]; default?: string | number | boolean }>
}

interface ActorInfo {
  nodePath: string
  displayName: string
  description?: string
}

interface SceneCapabilities {
  name: string
  description?: string
  canvas: { width: number; height: number }
  actors: ActorInfo[]
  states: StateInfo[]
  actions: ActionInfo[]
}

/**
 * Walk a scene's folder tree and collect all available states and actions.
 */
export async function getSceneCapabilities(scenePath: string): Promise<SceneCapabilities> {
  const manifest: SceneManifest = JSON.parse(
    await readFile(join(scenePath, 'scene.json'), 'utf-8'),
  )

  const actors: ActorInfo[] = []
  const states: StateInfo[] = []
  const actions: ActionInfo[] = []

  for (const entry of manifest.assembly) {
    const entryPath = join(scenePath, entry.path)
    if (entry.type === 'actor') {
      await collectFromActor(entryPath, '', actors, states, actions)
    } else {
      await collectFromPart(entryPath, '', states)
    }
  }

  return { name: manifest.name, description: manifest.description, canvas: manifest.canvas, actors, states, actions }
}

async function collectFromActor(
  folderPath: string,
  parentNodePath: string,
  actors: ActorInfo[],
  states: StateInfo[],
  actions: ActionInfo[],
): Promise<void> {
  const manifest: ActorManifest = JSON.parse(
    await readFile(join(folderPath, 'actor.json'), 'utf-8'),
  )
  const nodePath = parentNodePath ? `${parentNodePath}.${manifest.id}` : manifest.id

  // Collect actor info (only top-level actors, not sub-actors like head)
  if (!parentNodePath) {
    actors.push({
      nodePath,
      displayName: manifest.displayName || manifest.id,
      description: manifest.description,
    })
  }

  // Collect states from actor manifest
  if (manifest.states) {
    for (const [group, stateGroup] of Object.entries(manifest.states)) {
      const options = Object.keys(stateGroup)
      const loopOptions: string[] = []
      for (const [stateName, overrides] of Object.entries(stateGroup)) {
        // Check if any part override in this state has loop: true
        if (overrides && typeof overrides === 'object') {
          for (const partOverride of Object.values(overrides)) {
            if (partOverride && typeof partOverride === 'object' && 'loop' in partOverride && partOverride.loop) {
              loopOptions.push(stateName)
              break
            }
          }
        }
      }
      states.push({ nodePath, group, options, loopOptions })
    }
  }

  // Collect actions
  if (manifest.actions) {
    for (const action of manifest.actions) {
      actions.push({ nodePath, ...action })
    }
  }

  // Recurse into children
  for (const child of manifest.children) {
    const childPath = join(folderPath, child.path)
    if (child.type === 'actor') {
      await collectFromActor(childPath, nodePath, actors, states, actions)
    } else {
      await collectFromPart(childPath, nodePath, states)
    }
  }
}

async function collectFromPart(
  folderPath: string,
  parentNodePath: string,
  states: StateInfo[],
): Promise<void> {
  const manifest: PartManifest = JSON.parse(
    await readFile(join(folderPath, 'part.json'), 'utf-8'),
  )
  const nodePath = parentNodePath ? `${parentNodePath}.${manifest.id}` : manifest.id

  if (manifest.states) {
    for (const [group, stateGroup] of Object.entries(manifest.states)) {
      states.push({
        nodePath,
        group,
        loopOptions: [],
        options: Object.keys(stateGroup),
      })
    }
  }
}

/**
 * Generate a director system prompt from scene capabilities.
 */
export function generateDirectorPrompt(caps: SceneCapabilities): string {
  const lines: string[] = []

  lines.push('# Puppet Show Director')
  lines.push('')
  lines.push('You are a theatrical puppet show director. Given a situation, scenario, or theme, you write a performance script.')
  lines.push('')
  lines.push(`## Stage: ${caps.name}`)
  if (caps.description) {
    lines.push(caps.description)
  }
  lines.push(`- Canvas: ${caps.canvas.width}x${caps.canvas.height} pixels`)
  lines.push('- The character starts at center stage (x = 0). Positive x moves right, negative left.')
  lines.push('- Movement range: -300 (far left) to 300 (far right)')
  lines.push('')

  // ── Characters ──
  if (caps.actors.length > 0) {
    lines.push('## Characters')
    lines.push('')
    for (const actor of caps.actors) {
      lines.push(`### ${actor.displayName} (\`${actor.nodePath}\`)`)
      if (actor.description) {
        lines.push(actor.description)
      }
      lines.push('')
    }
  }

  // ── Available actions ──
  lines.push('## Available Actions')
  lines.push('')
  lines.push('Your output is a JSON object with a single key `script` containing an array of Action objects.')
  lines.push('')

  // Built-in stage actions
  lines.push('### moveTo')
  lines.push('Move a character horizontally on stage.')
  lines.push('```json')
  lines.push('{ "type": "moveTo", "x": 100, "ms": 1200 }')
  lines.push('{ "type": "moveTo", "target": "mouse", "x": -200, "ms": 2000 }')
  lines.push('```')
  lines.push('- Without `target`: moves the main character. With `target`: moves a specific actor.')
  lines.push('- `x`: horizontal offset from base position. 0=origin, -300=far left, 300=far right')
  lines.push('- `ms`: duration in milliseconds (800-2000 typical)')
  lines.push('')

  lines.push('### camera')
  lines.push('Control the camera viewport — zoom, pan, follow.')
  lines.push('```json')
  lines.push('{ "type": "camera", "mode": "fullFrame", "ms": 500 }')
  lines.push('{ "type": "camera", "mode": "lookAt", "target": "cat", "zoom": "medium", "ms": 800 }')
  lines.push('{ "type": "camera", "mode": "lookAt", "target": "mouse", "zoom": "close", "follow": true, "ms": 600 }')
  lines.push('```')
  lines.push('- `fullFrame`: reset to show the full stage')
  lines.push('- `lookAt`: frame the camera on a target actor')
  lines.push('- `zoom`: `"wide"` (1.3x), `"medium"` (1.8x), `"close"` (2.5x), or a number')
  lines.push('- `follow`: if true (default), camera tracks the actor as it moves')
  lines.push('- `ms`: transition duration in milliseconds')
  lines.push('- Use camera cuts to add cinematic energy — close-ups for dialogue, wide shots for action')
  lines.push('')

  lines.push('### say')
  lines.push('Character speaks with voice and lip sync (TTS is automatic).')
  lines.push('```json')
  lines.push('{ "type": "say", "text": "Oh my, what a wonderful day! [laughs]" }')
  lines.push('```')
  lines.push('- Keep individual lines under 2 sentences.')
  lines.push('- This triggers TTS audio + automatic lip sync animation.')
  lines.push('- **Expressive tags**: You can embed these tags in dialogue text to control vocal delivery:')
  lines.push('  `[laughs]` `[sighs]` `[whispers]` `[excited]` `[slow]` `[sad]` `[surprised]`')
  lines.push('  Tags affect the next ~5 words before returning to normal delivery. Use sparingly for impact.')
  lines.push('')

  lines.push('### wait')
  lines.push('Pause before the next action.')
  lines.push('```json')
  lines.push('{ "type": "wait", "ms": 600 }')
  lines.push('```')
  lines.push('')

  // setState — generated from scene capabilities
  lines.push('### setState')
  lines.push('Set a visual state on any scene element.')
  lines.push('```json')
  lines.push('{ "type": "setState", "target": "<nodePath>", "group": "<groupName>", "value": "<stateName>" }')
  lines.push('```')
  lines.push('**IMPORTANT**: `target` is the node path (e.g., `"cat.head"`, `"background"`). The state group name goes in `group`, NOT appended to target.')
  lines.push('Examples:')
  lines.push('```json')
  lines.push('{ "type": "setState", "target": "cat.head", "group": "expression", "value": "happy" }')
  lines.push('{ "type": "setState", "target": "background", "group": "scene", "value": "lights-off" }')
  lines.push('{ "type": "setState", "target": "cat", "group": "pose", "value": "hands-on-hips" }')
  lines.push('```')
  lines.push('WRONG: `"target": "cat.head.expression"` — this merges nodePath and group. Keep them separate.')
  lines.push('WRONG: `"target": "background/scene"` — use `"target": "background", "group": "scene"` instead.')
  lines.push('')

  lines.push('### playSequence')
  lines.push('Trigger a one-shot animation (video plays once, then resets to idle). For non-looping video states.')
  lines.push('```json')
  lines.push('{ "type": "playSequence", "target": "mouse", "group": "action", "value": "drinking", "ms": 5000 }')
  lines.push('```')
  lines.push('- Sets the state, waits for `ms`, then resets to `idle`. Use for single-play video animations.')
  lines.push('')

  lines.push('Available states:')
  lines.push('')

  for (const s of caps.states) {
    // Skip mouth — driven automatically by lip sync, not by the director
    if (s.group === 'mouth') continue

    const optionLabels = s.options.map(o => {
      const isLoop = s.loopOptions.includes(o)
      return isLoop ? `\`${o}\` *(loop)*` : `\`${o}\``
    }).join(', ')
    lines.push(`- **${s.nodePath}** — \`${s.group}\`: ${optionLabels}`)
  }

  // Note about loop states if any exist
  const hasLoopStates = caps.states.some(s => s.loopOptions.length > 0)
  if (hasLoopStates) {
    lines.push('')
    lines.push('**Loop states and motion sync**: States marked *(loop)* are looping video animations that only play while the actor is moving via `moveTo`. Without a `moveTo`, the video stays paused. Always pair loop states with a `moveTo` to see the animation. Use `setState` to activate the loop state BEFORE the `moveTo`.')
    lines.push('Non-loop video states (like `drinking`) play once automatically — use `playSequence` for those.')
  }

  lines.push('')

  // ── Performance guidelines ──
  lines.push('## Performance Guidelines')
  lines.push('')
  lines.push('### Expression & Timing')
  lines.push('1. **Set state BEFORE speaking** — change the face/expression before the line is delivered')
  lines.push('2. **Theatrical pacing**: Add waits between actions (200-600ms) for natural rhythm')
  lines.push('3. **Use all available states** — vary expressions, don\'t just repeat the same ones')
  lines.push('4. **Dialogue**: 2-6 spoken lines. Keep each line under 2 sentences. Punchy, theatrical, expressive.')
  lines.push('5. **Total duration**: Aim for 20-50 seconds of stage time')
  lines.push('6. **Variety**: Mix movement, states, dialogue, and pauses — don\'t just stand and talk')
  lines.push('')

  lines.push('### Camera Directing (Cinematic Principles)')
  lines.push('- **Wide shot**: Establish context, show the full stage, use for physical comedy and movement')
  lines.push('- **Medium shot**: Default for dialogue — shows face + body gestures')
  lines.push('- **Close-up**: Amplify emotions, reaction shots, deliver punchlines. Hold 1-1.5 seconds post-joke.')
  lines.push('- **Hard cuts by default** (`ms: 0`): Most camera changes should be instant cuts — snappy and punchy.')
  lines.push('- **Smooth transitions only when motivated**: Use `ms: 500-800` ONLY for revealing pull-backs (e.g., zoom→wide to show both characters). Never for switching between subjects.')
  lines.push('- **Cut to close-up BEFORE the punchline** — let the camera arrive, then deliver the line')
  lines.push('- **Reaction shots**: After a punchline, hold the reaction for 0.8-1.5 seconds before moving on')
  lines.push('- **No shot longer than 3 seconds without motivation** (dialogue, movement, or reaction)')
  lines.push('- **Camera before moveTo** — switch camera BEFORE a character moves so the audience sees the motion')
  lines.push('- **Follow for chase scenes** — use `follow: true` BEFORE starting the moveTo, not after')
  lines.push('')

  lines.push('### Comedy Structure')
  lines.push('- **Setup (first 1/3)**: Establish the situation in a wide shot. Plant visual info the audience will need later.')
  lines.push('- **Escalation (middle 1/3)**: Complications, misdirection, building tension. Mix medium and close shots.')
  lines.push('- **Punchline + Tag (final 1/3)**: Close-up for the punchline. Hold the reaction. Optional callback or tag joke.')
  lines.push('- **Silence creates comedy**: Use 0.5-1 second pauses before a punchline to build anticipation.')
  lines.push('- **Physical comedy in wide shot, emotional comedy in close-up.**')
  lines.push('- **End with a wide shot** — the "full picture" moment that resolves the bit.')
  lines.push('')

  lines.push('### Narrative Coherence (Critical)')
  lines.push('- **Visual truth**: If a character or object is visible on stage, dialogue CANNOT contradict it.')
  lines.push('  For example: if a mouse character is on stage, you cannot say "it was actually a dust bunny."')
  lines.push('- **Dramatic irony is powerful**: The audience seeing what the character doesn\'t is funnier than a reveal that contradicts the visuals.')
  lines.push('- **Object permanence**: Characters on stage remain until explicitly moved or hidden.')
  lines.push('- **Plant-payoff**: Anything referenced in the punchline must be established earlier (visually or in dialogue).')
  lines.push('- **State consistency**: If you set a character to a state, it stays until you change it. Don\'t forget what state things are in.')
  lines.push('')

  lines.push('## Output Format')
  lines.push('')
  lines.push('Return a JSON object: `{ "script": [ ...actions ] }`')
  lines.push('No markdown, no code fences, no explanation — just the JSON object.')

  return lines.join('\n')
}
