/**
 * Scene graph types for the puppet animation system.
 *
 * Architecture:
 * - SceneConfig is the root: canvas dimensions + top-level nodes
 * - Nodes form a tree: Groups contain children, Parts are visual leaves
 * - Any node can have StateGroups: categories of mutually exclusive states
 * - States override properties of descendant Parts when active
 * - "_rest" key in overrides targets all children not explicitly listed
 *
 * Designed for AI animation engine access via function calling:
 *   scene.getNode('cat.head').setState('expression', 'happy')
 *   scene.getNode('cat').getChildren()
 */

// ─── Scene Config ─────────────────────────────────────────────────────────────

export interface SceneConfig {
  name: string
  canvas: { width: number; height: number }
  nodes: SceneNode[]
}

// ─── Node Types ───────────────────────────────────────────────────────────────

export type SceneNode = GroupNode | PartNode

interface NodeBase {
  id: string
  visible: boolean
  locked: boolean
  states?: StateMap
}

/** Container node — holds children, no visual of its own */
export interface GroupNode extends NodeBase {
  type: 'group'
  children: SceneNode[]
}

/** Visual leaf node — has an asset image and transform */
export interface PartNode extends NodeBase {
  type: 'part'
  asset: string
  x: number
  y: number
  width: number
  height: number
  z: number
  pivot?: [number, number]  // normalized [0-1, 0-1]
}

// ─── State System ─────────────────────────────────────────────────────────────

/** Maps group name → StateGroup. Example: { expression: {...}, mouth: {...} } */
export type StateMap = Record<string, StateGroup>

/** A group of mutually exclusive states. Example: { neutral: {}, happy: {...} } */
export type StateGroup = Record<string, StateOverrides>

/**
 * Overrides applied when a state is active.
 * Key = child part ID (or "_rest" for all unmentioned children).
 * Value = partial PartNode properties to override.
 */
export type StateOverrides = Record<string, PartOverride>

export type PartOverride = Partial<Pick<PartNode, 'asset' | 'visible' | 'x' | 'y' | 'width' | 'height' | 'pivot'>> & {
  /** If true, video assets loop playback. Default false (play once). */
  loop?: boolean
}

// ─── Runtime Types ────────────────────────────────────────────────────────────

/** Tracks active states. Key = node path, Value = { groupName: stateName } */
export type ActiveStates = Record<string, Record<string, string>>

/** Flattened part ready for canvas rendering (after applying state overrides) */
export interface ResolvedPart {
  id: string
  path: string         // dot-path in tree, e.g. "cat.head.face"
  parentPath: string   // parent group path
  asset: string
  x: number
  y: number
  width: number
  height: number
  z: number
  visible: boolean
  locked: boolean
  pivot?: [number, number]
  loop?: boolean
}

/** Entry for tree view rendering */
export interface NodeEntry {
  node: SceneNode
  path: string
  depth: number
  parentPath: string
}

// ─── Puppet State (for animation director) ────────────────────────────────────

/** Camera viewport state */
export interface CameraState {
  mode: 'fullFrame' | 'lookAt'
  /** Actor path to frame (e.g. "cat", "mouse") */
  target?: string
  /** Scale factor (1 = full frame, 2.5 = close-up) */
  zoom: number
  /** Continuously re-center on target as it moves */
  follow: boolean
  /** Transition duration in ms */
  transitionMs: number
}

export interface ScenePuppetState {
  x: number
  emotion: string
  mouthShape: string
  bgVariant: string
  isWalking: boolean
  isTalking: boolean
  spokenText: string
  /** Generic state store set by director setState actions. nodePath → { group: value } */
  states: Record<string, Record<string, string>>
  /** Per-actor positions set by targeted moveTo actions */
  positions: Record<string, { x: number; y: number }>
  /** Actors currently being moved by moveTo (for syncing video playback) */
  movingActors: Record<string, boolean>
  /** Camera viewport state */
  camera: CameraState
}

// Rhubarb phonemes → mouth variant keys
export const PHONEME_TO_MOUTH: Record<string, string> = {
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
