/**
 * Scene disassembler — writes a SceneConfig back to the actor folder tree.
 * Reverse of scene-assembler: takes assembled config and writes individual manifests.
 *
 * Asset path de-resolution:
 *   Assembler: "cat-body.png" → "actors/cat/body/assets/cat-body.png" (scene-relative)
 *   Disassembler: "actors/cat/body/assets/cat-body.png" → "cat-body.png" (basename)
 */

import { readFile, writeFile } from 'fs/promises'
import { join, basename } from 'path'
import type { SceneConfig, GroupNode, PartNode, StateMap } from './scene-types'
import type { SceneManifest, ActorManifest, PartManifest } from './actor-types'

/**
 * Write a SceneConfig back to the actor folder tree.
 * Reads existing manifests to preserve actor metadata (rig, actions, displayName),
 * then updates only the fields that come from SceneConfig.
 */
export async function disassembleScene(
  config: SceneConfig,
  scenePath: string,
): Promise<void> {
  // Read existing scene.json to preserve assembly structure
  const sceneManifestPath = join(scenePath, 'scene.json')
  const sceneManifest: SceneManifest = JSON.parse(await readFile(sceneManifestPath, 'utf-8'))

  // Update scene-level fields
  sceneManifest.name = config.name
  sceneManifest.canvas = config.canvas
  await writeFile(sceneManifestPath, JSON.stringify(sceneManifest, null, 2) + '\n')

  // Walk assembly entries and update each folder
  for (const entry of sceneManifest.assembly) {
    const entryPath = join(scenePath, entry.path)

    if (entry.type === 'actor') {
      const existing: ActorManifest = JSON.parse(
        await readFile(join(entryPath, 'actor.json'), 'utf-8'),
      )
      const node = config.nodes.find(n => n.id === existing.id)
      if (node && node.type === 'group') {
        await writeActorFolder(node, entryPath, existing)
      }
    } else {
      const existing: PartManifest = JSON.parse(
        await readFile(join(entryPath, 'part.json'), 'utf-8'),
      )
      const node = config.nodes.find(n => n.id === existing.id)
      if (node && node.type === 'part') {
        await writePartFolder(node, entryPath)
      }
    }
  }
}

// ─── Folder Writers ──────────────────────────────────────────────────────────

/**
 * Write an actor's data back to its folder.
 * Preserves rig, actions, displayName from existing manifest.
 * Updates states (with de-resolved asset paths).
 * Recursively writes children.
 */
async function writeActorFolder(
  node: GroupNode,
  folderPath: string,
  existing: ActorManifest,
): Promise<void> {
  // Update actor.json — preserve metadata, update states
  const updated: ActorManifest = {
    ...existing,
    states: node.states ? unresolveStateAssets(node.states) : undefined,
  }

  // Clean undefined fields for tidy JSON
  if (!updated.states) delete updated.states

  await writeFile(
    join(folderPath, 'actor.json'),
    JSON.stringify(updated, null, 2) + '\n',
  )

  // Recursively write children
  for (const childRef of existing.children) {
    const childPath = join(folderPath, childRef.path)

    if (childRef.type === 'actor') {
      const childExisting: ActorManifest = JSON.parse(
        await readFile(join(childPath, 'actor.json'), 'utf-8'),
      )
      const childNode = node.children.find(c => c.id === childExisting.id)
      if (childNode && childNode.type === 'group') {
        await writeActorFolder(childNode, childPath, childExisting)
      }
    } else {
      const childExisting: PartManifest = JSON.parse(
        await readFile(join(childPath, 'part.json'), 'utf-8'),
      )
      const childNode = node.children.find(c => c.id === childExisting.id)
      if (childNode && childNode.type === 'part') {
        await writePartFolder(childNode, childPath)
      }
    }
  }
}

/**
 * Write a part's data back to its folder.
 * Converts scene-relative asset paths back to filenames.
 */
async function writePartFolder(
  node: PartNode,
  folderPath: string,
): Promise<void> {
  const manifest: PartManifest = {
    id: node.id,
    asset: basename(node.asset),
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    z: node.z,
    visible: node.visible,
    locked: node.locked,
    ...(node.pivot ? { pivot: node.pivot } : {}),
    ...(node.states ? { states: unresolveStateAssets(node.states) } : {}),
  }

  await writeFile(
    join(folderPath, 'part.json'),
    JSON.stringify(manifest, null, 2) + '\n',
  )
}

// ─── Asset De-resolution ─────────────────────────────────────────────────────

/**
 * Convert scene-relative asset paths in state overrides back to filenames.
 * e.g. "actors/cat/head/face/assets/cat-head-happy.png" → "cat-head-happy.png"
 */
function unresolveStateAssets(states: StateMap): StateMap {
  const result: StateMap = {}
  for (const [groupName, group] of Object.entries(states)) {
    result[groupName] = {}
    for (const [stateName, overrides] of Object.entries(group)) {
      result[groupName][stateName] = {}
      for (const [partId, override] of Object.entries(overrides)) {
        result[groupName][stateName][partId] = override.asset
          ? { ...override, asset: basename(override.asset) }
          : { ...override }
      }
    }
  }
  return result
}
