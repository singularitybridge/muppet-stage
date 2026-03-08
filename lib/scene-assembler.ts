/**
 * Scene assembler — reads the actor folder tree and produces a SceneConfig.
 *
 * Folder structure:
 *   scenes/cat-stage/
 *   ├── scene.json          (SceneManifest)
 *   ├── background/
 *   │   ├── part.json       (PartManifest)
 *   │   └── assets/
 *   └── actors/cat/
 *       ├── actor.json      (ActorManifest)
 *       ├── body/
 *       │   ├── part.json
 *       │   └── assets/
 *       └── head/
 *           ├── actor.json
 *           ├── face/
 *           │   ├── part.json
 *           │   └── assets/
 *           └── ...
 *
 * The assembler walks this tree and produces a SceneConfig (the same type
 * used by the renderer and editor), so existing code works without changes.
 */

import { readFile, readdir, stat } from 'fs/promises'
import { join, relative } from 'path'
import type { SceneConfig, SceneNode, GroupNode, PartNode } from './scene-types'
import type { SceneManifest, ActorManifest, PartManifest } from './actor-types'

// ─── Public API ──────────────────────────────────────────────────────────────

export interface AssembledScene {
  config: SceneConfig
  assets: string[]         // all asset paths relative to scene root
  actorPaths: string[]     // all actor folder paths relative to scene root
  actorNodePaths: string[] // actor node dot-paths (e.g. "cat", "cat.head") for UI
}

/**
 * Assemble a full SceneConfig from a scene folder tree.
 * @param scenePath - absolute path to the scene folder (e.g. /path/to/scenes/cat-stage)
 */
export async function assembleScene(scenePath: string): Promise<AssembledScene> {
  const manifestPath = join(scenePath, 'scene.json')
  const manifest: SceneManifest = JSON.parse(await readFile(manifestPath, 'utf-8'))

  const nodes: SceneNode[] = []
  const assets: string[] = []
  const actorPaths: string[] = []
  const actorNodePaths: string[] = []

  for (const entry of manifest.assembly) {
    const entryPath = join(scenePath, entry.path)

    if (entry.type === 'actor') {
      const { node, discoveredAssets, discoveredActors, discoveredActorNodePaths } = await readActorFolder(entryPath, scenePath, '')
      nodes.push(node)
      assets.push(...discoveredAssets)
      actorPaths.push(...discoveredActors)
      actorNodePaths.push(...discoveredActorNodePaths)
    } else {
      const { node, discoveredAssets } = await readPartFolder(entryPath, scenePath)
      nodes.push(node)
      assets.push(...discoveredAssets)
    }
  }

  return {
    config: {
      name: manifest.name,
      canvas: manifest.canvas,
      nodes,
    },
    assets,
    actorPaths,
    actorNodePaths,
  }
}

// ─── Folder Readers ──────────────────────────────────────────────────────────

interface ReadActorResult {
  node: GroupNode
  discoveredAssets: string[]
  discoveredActors: string[]
  discoveredActorNodePaths: string[]
}

/**
 * Read an actor folder → GroupNode with children.
 * Recursively reads child actors and parts.
 */
async function readActorFolder(
  folderPath: string,
  sceneRoot: string,
  parentNodePath: string,
): Promise<ReadActorResult> {
  const manifestPath = join(folderPath, 'actor.json')
  const manifest: ActorManifest = JSON.parse(await readFile(manifestPath, 'utf-8'))

  const nodePath = parentNodePath ? `${parentNodePath}.${manifest.id}` : manifest.id

  const children: SceneNode[] = []
  const discoveredAssets: string[] = []
  const discoveredActors: string[] = [relative(sceneRoot, folderPath)]
  const discoveredActorNodePaths: string[] = [nodePath]

  // Map child ID → folder path (needed for resolving state override asset paths)
  const childFolderMap: Record<string, string> = {}

  for (const childRef of manifest.children) {
    const childPath = join(folderPath, childRef.path)

    if (childRef.type === 'actor') {
      const result = await readActorFolder(childPath, sceneRoot, nodePath)
      children.push(result.node)
      discoveredAssets.push(...result.discoveredAssets)
      discoveredActors.push(...result.discoveredActors)
      discoveredActorNodePaths.push(...result.discoveredActorNodePaths)
      childFolderMap[result.node.id] = childPath
    } else {
      const result = await readPartFolder(childPath, sceneRoot)
      children.push(result.node)
      discoveredAssets.push(...result.discoveredAssets)
      childFolderMap[result.node.id] = childPath
    }
  }

  // Resolve asset paths in actor-level state overrides.
  // State overrides target child parts by ID — assets live in the target child's assets/ folder.
  let resolvedStates = manifest.states
  if (resolvedStates) {
    resolvedStates = resolveActorStateAssets(resolvedStates, childFolderMap, sceneRoot)
  }

  const node: GroupNode = {
    id: manifest.id,
    type: 'group',
    visible: true,
    locked: false,
    children,
    ...(resolvedStates ? { states: resolvedStates } : {}),
  }

  return { node, discoveredAssets, discoveredActors, discoveredActorNodePaths }
}

interface ReadPartResult {
  node: PartNode
  discoveredAssets: string[]
}

/**
 * Read a part folder → PartNode.
 * Resolves asset paths relative to scene root.
 */
async function readPartFolder(
  folderPath: string,
  sceneRoot: string,
): Promise<ReadPartResult> {
  const manifestPath = join(folderPath, 'part.json')
  const manifest: PartManifest = JSON.parse(await readFile(manifestPath, 'utf-8'))

  // Resolve asset path: part.json says "cat-body.png", actual file is at folderPath/assets/cat-body.png
  // We store the scene-relative path so the renderer can request it via the asset API
  const assetRelative = resolveAssetPath(folderPath, manifest.asset, sceneRoot)

  // Discover all assets in the assets/ subfolder
  const discoveredAssets = await discoverAssets(folderPath, sceneRoot)

  // Also resolve any state override asset paths
  let resolvedStates = manifest.states
  if (resolvedStates) {
    resolvedStates = resolvePartStateAssets(resolvedStates, folderPath, sceneRoot)
  }

  const node: PartNode = {
    id: manifest.id,
    type: 'part',
    asset: assetRelative,
    x: manifest.x,
    y: manifest.y,
    width: manifest.width,
    height: manifest.height,
    z: manifest.z,
    visible: manifest.visible ?? true,
    locked: manifest.locked ?? false,
    ...(manifest.pivot ? { pivot: manifest.pivot } : {}),
    ...(resolvedStates ? { states: resolvedStates } : {}),
  }

  return { node, discoveredAssets }
}

// ─── Asset Resolution ────────────────────────────────────────────────────────

/**
 * Convert a part-relative asset filename to a scene-relative path.
 * e.g. "cat-body.png" in folder "actors/cat/body" → "actors/cat/body/assets/cat-body.png"
 */
function resolveAssetPath(partFolder: string, assetFilename: string, sceneRoot: string): string {
  const absolutePath = join(partFolder, 'assets', assetFilename)
  return relative(sceneRoot, absolutePath)
}

/**
 * Resolve asset paths inside part-level state overrides.
 * The part owns the states, so all assets resolve relative to its own assets/ folder.
 */
function resolvePartStateAssets(
  states: PartManifest['states'],
  partFolder: string,
  sceneRoot: string,
): PartManifest['states'] {
  if (!states) return states

  const resolved: typeof states = {}
  for (const [groupName, group] of Object.entries(states)) {
    resolved[groupName] = {}
    for (const [stateName, overrides] of Object.entries(group)) {
      resolved[groupName][stateName] = {}
      for (const [partId, override] of Object.entries(overrides)) {
        resolved[groupName][stateName][partId] = override.asset
          ? { ...override, asset: resolveAssetPath(partFolder, override.asset, sceneRoot) }
          : { ...override }
      }
    }
  }
  return resolved
}

/**
 * Resolve asset paths inside actor-level state overrides.
 * State overrides target child parts by ID — assets live in the target child's assets/ folder.
 * e.g. head/actor.json state { "face": { "asset": "cat-head-happy.png" } }
 *      → resolves to "actors/cat/head/face/assets/cat-head-happy.png"
 */
function resolveActorStateAssets(
  states: NonNullable<ActorManifest['states']>,
  childFolderMap: Record<string, string>,
  sceneRoot: string,
): ActorManifest['states'] {
  const resolved: typeof states = {}
  for (const [groupName, group] of Object.entries(states)) {
    resolved[groupName] = {}
    for (const [stateName, overrides] of Object.entries(group)) {
      resolved[groupName][stateName] = {}
      for (const [partId, override] of Object.entries(overrides)) {
        if (override.asset && childFolderMap[partId]) {
          // Resolve asset relative to the target child's assets/ folder
          resolved[groupName][stateName][partId] = {
            ...override,
            asset: resolveAssetPath(childFolderMap[partId], override.asset, sceneRoot),
          }
        } else {
          resolved[groupName][stateName][partId] = { ...override }
        }
      }
    }
  }
  return resolved
}

/**
 * Discover all asset files in a folder's assets/ subfolder.
 * Returns paths relative to scene root.
 */
async function discoverAssets(folderPath: string, sceneRoot: string): Promise<string[]> {
  const assetsDir = join(folderPath, 'assets')
  try {
    const dirStat = await stat(assetsDir)
    if (!dirStat.isDirectory()) return []

    const files = await readdir(assetsDir)
    return files
      .filter(f => !f.startsWith('.'))
      .map(f => relative(sceneRoot, join(assetsDir, f)))
  } catch {
    return [] // no assets/ folder is fine
  }
}

// ─── Legacy Fallback ─────────────────────────────────────────────────────────

/**
 * Check if a scene folder uses the new actor structure (has scene.json with assembly).
 */
export async function isActorScene(scenePath: string): Promise<boolean> {
  try {
    const manifestPath = join(scenePath, 'scene.json')
    const raw = await readFile(manifestPath, 'utf-8')
    const data = JSON.parse(raw)
    return Array.isArray(data.assembly)
  } catch {
    return false
  }
}
