/**
 * Actor system types for the puppet animation engine.
 *
 * Architecture:
 * - SceneManifest is the root: canvas + assembly list of actors/parts
 * - ActorManifest defines a controllable element: children, states, actions, rig
 * - PartManifest defines a visual leaf: asset, position, dimensions
 * - ActorBehavior is the runtime interface: tick() each frame, returns transforms
 *
 * Each actor is a self-contained folder:
 *   scenes/cat-stage/actors/cat/head/
 *     ├── actor.json    — manifest (states, actions, children)
 *     ├── head.ts       — behavior code (animation, rig)
 *     └── face/
 *         ├── part.json — visual config
 *         └── assets/   — images
 */

import type { StateMap, ScenePuppetState } from './scene-types'

// ─── Scene Manifest ──────────────────────────────────────────────────────────

/** Root manifest for a scene (scene.json) */
export interface SceneManifest {
  name: string
  description?: string
  canvas: { width: number; height: number }
  assembly: AssemblyEntry[]
}

/** Reference to a top-level actor or part in the scene */
export type AssemblyEntry =
  | { type: 'actor'; path: string }   // e.g. "actors/cat"
  | { type: 'part'; path: string }    // e.g. "background"

// ─── Actor Manifest ──────────────────────────────────────────────────────────

/** Manifest for an actor (actor.json) — declares what this element can do */
export interface ActorManifest {
  id: string
  displayName?: string
  /** Visual description + personality for the AI director */
  description?: string
  children: ActorChildRef[]
  rig?: {
    module: string                    // relative path to .ts behavior file
    config?: Record<string, unknown>  // passed to the behavior module
  }
  states?: StateMap                   // same format as scene-types StateMap
  actions?: ActionDeclaration[]
}

/** Reference to a child actor or part within an actor folder */
export interface ActorChildRef {
  type: 'actor' | 'part'
  path: string                        // relative folder name, e.g. "head", "body"
}

/** Declares an action the actor can perform (for AI function calling) */
export interface ActionDeclaration {
  name: string
  description?: string
  params?: Record<string, ActionParam>
}

export interface ActionParam {
  type: 'string' | 'number' | 'boolean'
  description?: string
  enum?: string[]
  default?: string | number | boolean
}

// ─── Part Manifest ───────────────────────────────────────────────────────────

/** Manifest for a visual leaf (part.json) */
export interface PartManifest {
  id: string
  asset: string                       // relative to own assets/ folder
  x: number
  y: number
  width: number
  height: number
  z: number
  pivot?: [number, number]            // normalized [0-1, 0-1]
  visible?: boolean                   // default true
  locked?: boolean                    // default false
  states?: StateMap                   // parts can have states too (e.g. background)
}

// ─── Actor Behavior (runtime interface) ──────────────────────────────────────

/** Runtime context passed to actor behavior modules */
export interface ActorContext {
  /** Get the current value of a state group */
  getState(group: string): string | undefined
  /** Set a state group value */
  setState(group: string, value: string): void
  /** Read a custom data value */
  getData<T = unknown>(key: string): T | undefined
  /** Store a custom data value */
  setData(key: string, value: unknown): void
}

/** CSS transforms returned by an actor's tick() for its parts */
export interface RigOutput {
  /** Part ID → CSS transform string */
  transforms: Record<string, string>
  /** Part ID → CSS transform-origin override */
  origins?: Record<string, string>
  /** Render group declarations */
  groups?: RigGroup[]
  /**
   * Active states to apply. Two formats:
   * - Simple: { stateGroup: value } — applied to this actor's node path
   * - Targeted: { 'nodePath:stateGroup': value } — applied to a specific node
   */
  activeStates?: Record<string, string>
}

/** A render group — tells the renderer how to group parts under a shared transform */
export interface RigGroup {
  name: string
  /** Which part IDs belong to this group */
  partIds: string[]
  /** CSS transform for the group wrapper div */
  wrapperTransform: string
  /** CSS transform-origin for the group wrapper */
  wrapperOrigin: string
  /** If true, rendered outside the main rig wrapper (e.g. legs are grounded) */
  independent?: boolean
  /** Base z-index for ordering groups */
  z: number
  /** Part ID whose pivot defines the transform origin (renderer computes from part position) */
  pivotPartId?: string
  /** Position offset applied to this group */
  offset?: { x: number; y: number }
}

/**
 * The behavior interface every actor module exports.
 * The engine calls tick() each frame; the actor returns transforms for its parts.
 */
export interface ActorBehavior {
  /** Called once when the actor is mounted */
  init?(ctx: ActorContext): void

  /**
   * Called every animation frame.
   * @param dt - seconds since last frame
   * @param t - total elapsed seconds
   * @param puppetState - global puppet state (will be replaced by actor state in Phase 6)
   * @param ctx - actor runtime context
   * @returns CSS transforms for owned parts
   */
  tick(
    dt: number,
    t: number,
    puppetState: ScenePuppetState,
    ctx: ActorContext,
  ): RigOutput

  /** List available state groups and their options (for AI function calling) */
  getStates?(): Array<{ group: string; options: string[]; current?: string }>

  /** List available actions (for AI function calling) */
  getActions?(): ActionDeclaration[]

  /** Execute a named action */
  doAction?(name: string, params: Record<string, unknown>): Promise<void> | void
}
