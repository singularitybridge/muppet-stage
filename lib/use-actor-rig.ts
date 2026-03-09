'use client'

import { useRef, useEffect, useState } from 'react'
import type { ScenePuppetState, ActiveStates } from './scene-types'
import type { ActorBehavior, ActorContext, RigOutput } from './actor-types'

// ─── Actor Behavior Registry ─────────────────────────────────────────────────
// Static imports — webpack bundles these. In a future phase, this could be
// auto-generated from actor manifests by a build step.

import { createCatBehavior } from '@/scenes/cat-stage/actors/cat/cat'
import { createHeadBehavior } from '@/scenes/cat-stage/actors/cat/head/head'
import { createMouseBehavior } from '@/scenes/cat-stage/actors/mouse/mouse'

const BEHAVIOR_FACTORIES: Record<string, () => ActorBehavior> = {
  'cat': createCatBehavior,
  'cat.head': createHeadBehavior,
  'mouse': createMouseBehavior,
}

// ─── Actor Rig Output ────────────────────────────────────────────────────────

export interface ActorRigResult {
  /** Part ID → CSS transform */
  transforms: Record<string, string>
  /** Part ID → CSS transform-origin override */
  origins: Record<string, string>
  /** Merged rig groups from all actors */
  groups: NonNullable<RigOutput['groups']>
  /** Merged active states from all actors (node path → { group: value }) */
  activeStates: ActiveStates
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useActorRig(puppetState: ScenePuppetState): ActorRigResult {
  const [result, setResult] = useState<ActorRigResult>({
    transforms: {},
    origins: {},
    groups: [],
    activeStates: {},
  })

  const stateRef = useRef(puppetState)
  stateRef.current = puppetState

  const prevTimeRef = useRef(0)
  const frameRef = useRef(0)
  const behaviorsRef = useRef<{ path: string; behavior: ActorBehavior; ctx: ActorContext }[]>([])

  // Initialize behaviors once
  useEffect(() => {
    const instances: typeof behaviorsRef.current = []

    for (const [actorPath, factory] of Object.entries(BEHAVIOR_FACTORIES)) {
      const behavior = factory()

      const stateStore: Record<string, string> = {}
      const dataStore: Record<string, unknown> = {}
      const ctx: ActorContext = {
        getState: (group) => stateStore[group],
        setState: (group, value) => { stateStore[group] = value },
        getData: <T = unknown>(key: string) => dataStore[key] as T | undefined,
        setData: (key, value) => { dataStore[key] = value },
      }

      behavior.init?.(ctx)
      instances.push({ path: actorPath, behavior, ctx })
    }

    behaviorsRef.current = instances
  }, [])

  // Animation loop
  useEffect(() => {
    let active = true

    const animate = (now: number) => {
      if (!active) return

      const t = now / 1000
      const dt = prevTimeRef.current ? Math.min((now - prevTimeRef.current) / 1000, 0.05) : 0.016
      prevTimeRef.current = now

      const mergedTransforms: Record<string, string> = {}
      const mergedOrigins: Record<string, string> = {}
      const mergedGroups: NonNullable<RigOutput['groups']> = []
      const mergedActiveStates: ActiveStates = {}

      for (const { path, behavior, ctx } of behaviorsRef.current) {
        const output = behavior.tick(dt, t, stateRef.current, ctx)

        // Merge transforms
        for (const [partId, transform] of Object.entries(output.transforms)) {
          mergedTransforms[partId] = transform
        }

        // Merge origins
        if (output.origins) {
          for (const [partId, origin] of Object.entries(output.origins)) {
            mergedOrigins[partId] = origin
          }
        }

        // Collect groups
        if (output.groups) {
          mergedGroups.push(...output.groups)
        }

        // Merge active states
        if (output.activeStates) {
          for (const [key, value] of Object.entries(output.activeStates)) {
            if (key.includes(':')) {
              // Targeted format: "nodePath:stateGroup" → value
              const [nodePath, stateGroup] = key.split(':')
              if (!mergedActiveStates[nodePath]) mergedActiveStates[nodePath] = {}
              mergedActiveStates[nodePath][stateGroup] = value
            } else {
              // Simple format: stateGroup → value (applied to this actor's path)
              if (!mergedActiveStates[path]) mergedActiveStates[path] = {}
              mergedActiveStates[path][key] = value
            }
          }
        }
      }

      setResult({
        transforms: mergedTransforms,
        origins: mergedOrigins,
        groups: mergedGroups,
        activeStates: mergedActiveStates,
      })

      frameRef.current = requestAnimationFrame(animate)
    }

    frameRef.current = requestAnimationFrame(animate)

    return () => {
      active = false
      cancelAnimationFrame(frameRef.current)
    }
  }, [])

  return result
}
