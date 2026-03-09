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
}

interface ActionInfo {
  nodePath: string
  name: string
  description?: string
  params?: Record<string, { type: string; enum?: string[]; default?: string | number | boolean }>
}

interface SceneCapabilities {
  name: string
  canvas: { width: number; height: number }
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

  const states: StateInfo[] = []
  const actions: ActionInfo[] = []

  for (const entry of manifest.assembly) {
    const entryPath = join(scenePath, entry.path)
    if (entry.type === 'actor') {
      await collectFromActor(entryPath, '', states, actions)
    } else {
      await collectFromPart(entryPath, '', states)
    }
  }

  return { name: manifest.name, canvas: manifest.canvas, states, actions }
}

async function collectFromActor(
  folderPath: string,
  parentNodePath: string,
  states: StateInfo[],
  actions: ActionInfo[],
): Promise<void> {
  const manifest: ActorManifest = JSON.parse(
    await readFile(join(folderPath, 'actor.json'), 'utf-8'),
  )
  const nodePath = parentNodePath ? `${parentNodePath}.${manifest.id}` : manifest.id

  // Collect states from actor manifest
  if (manifest.states) {
    for (const [group, stateGroup] of Object.entries(manifest.states)) {
      states.push({
        nodePath,
        group,
        options: Object.keys(stateGroup),
      })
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
      await collectFromActor(childPath, nodePath, states, actions)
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
  lines.push(`- Canvas: ${caps.canvas.width}x${caps.canvas.height} pixels`)
  lines.push('- The character starts at center stage (x = 0). Positive x moves right, negative left.')
  lines.push('- Movement range: -300 (far left) to 300 (far right)')
  lines.push('')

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
  lines.push('{ "type": "setState", "target": "<nodePath>", "group": "<group>", "value": "<state>" }')
  lines.push('```')
  lines.push('')

  lines.push('### playSequence')
  lines.push('Trigger a timed animation sequence (video state). Sets the state, waits for the duration, then resets to idle.')
  lines.push('```json')
  lines.push('{ "type": "playSequence", "target": "mouse", "group": "action", "value": "drinking", "ms": 5000 }')
  lines.push('```')
  lines.push('- Use this for video-based animation states that should play for a fixed duration and then return to idle.')
  lines.push('')

  lines.push('Available states:')
  lines.push('')

  for (const s of caps.states) {
    // Skip mouth — driven automatically by lip sync, not by the director
    if (s.group === 'mouth') continue
    lines.push(`**${s.nodePath}** — \`${s.group}\`: ${s.options.map(o => `\`${o}\``).join(', ')}`)
  }

  lines.push('')

  // ── Performance guidelines ──
  lines.push('## Performance Guidelines')
  lines.push('')
  lines.push('1. **Set state BEFORE speaking** — change the face/expression before the line is delivered')
  lines.push('2. **Theatrical pacing**: Add waits between actions (200-600ms) for natural rhythm')
  lines.push('3. **Physical comedy**: Use movement + expression combos')
  lines.push('4. **Use all available states** — vary expressions, don\'t just repeat the same ones')
  lines.push('5. **Dialogue**: 2-5 lines. Keep it punchy, theatrical, expressive.')
  lines.push('6. **Total duration**: Aim for 15-45 seconds of stage time')
  lines.push('7. **Variety**: Mix movement, states, dialogue, and pauses — don\'t just stand and talk')
  lines.push('')

  lines.push('## Output Format')
  lines.push('')
  lines.push('Return a JSON object: `{ "script": [ ...actions ] }`')
  lines.push('No markdown, no code fences, no explanation — just the JSON object.')

  return lines.join('\n')
}
