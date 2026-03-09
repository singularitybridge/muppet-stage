/**
 * Scene graph utilities — tree traversal, state resolution, immutable updates.
 * Designed for both UI rendering and AI animation engine access.
 */

import type {
  SceneNode, SceneConfig, PartNode,
  ActiveStates, ResolvedPart, NodeEntry, PartOverride,
} from './scene-types'

// ─── Tree Traversal ───────────────────────────────────────────────────────────

/** Find a node by dot-separated path (e.g., "cat.head.face"). */
export function findNodeByPath(nodes: SceneNode[], path: string): SceneNode | undefined {
  const parts = path.split('.')
  let current: SceneNode[] = nodes
  for (let i = 0; i < parts.length; i++) {
    const node = current.find(n => n.id === parts[i])
    if (!node) return undefined
    if (i === parts.length - 1) return node
    if (node.type !== 'group') return undefined
    current = node.children
  }
  return undefined
}

/** Find a node by ID anywhere in the tree. Returns node + path. */
export function findNodeById(nodes: SceneNode[], id: string): { node: SceneNode; path: string } | undefined {
  const entries = getNodeEntries(nodes)
  const entry = entries.find(e => e.node.id === id)
  return entry ? { node: entry.node, path: entry.path } : undefined
}

/** Get flat list of all nodes with paths and depths (for tree view). */
export function getNodeEntries(nodes: SceneNode[], parentPath = '', depth = 0): NodeEntry[] {
  const entries: NodeEntry[] = []
  for (const node of nodes) {
    const path = parentPath ? `${parentPath}.${node.id}` : node.id
    entries.push({ node, path, depth, parentPath })
    if (node.type === 'group') {
      entries.push(...getNodeEntries(node.children, path, depth + 1))
    }
  }
  return entries
}

// ─── State Resolution ─────────────────────────────────────────────────────────

/**
 * Flatten the scene tree into a sorted list of ResolvedParts for canvas rendering.
 * Applies active state overrides + optional hover override.
 */
export function flattenTree(
  config: SceneConfig,
  activeStates: ActiveStates,
  hoverState?: { ownerPath: string; group: string; state: string } | null,
): ResolvedPart[] {
  const parts: ResolvedPart[] = []

  function walk(nodes: SceneNode[], parentPath: string, ancestorVisible: boolean, ancestorLocked: boolean) {
    for (const node of nodes) {
      const path = parentPath ? `${parentPath}.${node.id}` : node.id

      if (node.type === 'part') {
        const overrides = collectOverrides(node.id, path, config.nodes, activeStates, hoverState)

        const resolvedW = overrides.width ?? node.width
        const resolvedH = overrides.height ?? node.height
        const resolvedPivot = overrides.pivot ?? node.pivot

        // Auto-align by pivot when dimensions change but x/y aren't explicitly overridden.
        // Keeps the pivot point at the same canvas position across state variants.
        let resolvedX = overrides.x ?? node.x
        let resolvedY = overrides.y ?? node.y
        const dimsChanged = overrides.width !== undefined || overrides.height !== undefined
        if (dimsChanged && overrides.x === undefined && overrides.y === undefined) {
          const basePivot = node.pivot ?? [0.5, 0.5]
          const newPivot = resolvedPivot ?? [0.5, 0.5]
          const basePivotX = node.x + node.width * basePivot[0]
          const basePivotY = node.y + node.height * basePivot[1]
          resolvedX = Math.round(basePivotX - resolvedW * newPivot[0])
          resolvedY = Math.round(basePivotY - resolvedH * newPivot[1])
        }

        parts.push({
          id: node.id,
          path,
          parentPath,
          asset: overrides.asset ?? node.asset,
          x: resolvedX,
          y: resolvedY,
          width: resolvedW,
          height: resolvedH,
          z: node.z,
          visible: (overrides.visible ?? node.visible) && ancestorVisible,
          locked: node.locked || ancestorLocked,
          pivot: resolvedPivot,
          loop: overrides.loop,
        })
      } else if (node.type === 'group') {
        walk(
          node.children,
          path,
          ancestorVisible && node.visible,
          ancestorLocked || node.locked,
        )
      }
    }
  }

  walk(config.nodes, '', true, false)
  return parts.sort((a, b) => a.z - b.z)
}

/**
 * Collect all state overrides that apply to a given part.
 * Checks the part's own states + all ancestor group states.
 * Later state groups in the object override earlier ones.
 * Supports "_rest" key for targeting unmentioned children.
 */
function collectOverrides(
  partId: string,
  partPath: string,
  nodes: SceneNode[],
  activeStates: ActiveStates,
  hoverState?: { ownerPath: string; group: string; state: string } | null,
): PartOverride {
  let result: PartOverride = {}

  // Walk from root to part, checking each ancestor for active states
  const pathParts = partPath.split('.')
  for (let depth = 1; depth <= pathParts.length; depth++) {
    const ancestorPath = pathParts.slice(0, depth).join('.')
    const ancestor = findNodeByPath(nodes, ancestorPath)
    if (!ancestor?.states) continue

    // Merge active states for this ancestor
    const active = activeStates[ancestorPath]
    if (active) {
      for (const [groupName, stateName] of Object.entries(active)) {
        const overrides = resolveOverridesForPart(ancestor, partId, groupName, stateName)
        if (overrides) result = { ...result, ...overrides }
      }
    }

    // Apply hover state if it targets this ancestor
    // For hover preview, skip _rest visibility overrides so sibling parts stay visible
    if (hoverState && hoverState.ownerPath === ancestorPath) {
      const overrides = resolveOverridesForPart(ancestor, partId, hoverState.group, hoverState.state)
      if (overrides) {
        const isRestTarget = !ancestor.states?.[hoverState.group]?.[hoverState.state]?.[partId]
        if (isRestTarget && overrides.visible === false) {
          // Skip hiding parts via _rest during hover — only preview asset changes
          const { visible: _, ...withoutVisible } = overrides
          if (Object.keys(withoutVisible).length > 0) {
            result = { ...result, ...withoutVisible }
          }
        } else {
          result = { ...result, ...overrides }
        }
      }
    }
  }

  return result
}

/** Resolve what overrides a specific state applies to a specific part. */
function resolveOverridesForPart(
  owner: SceneNode,
  partId: string,
  groupName: string,
  stateName: string,
): PartOverride | null {
  const group = owner.states?.[groupName]
  if (!group || !group[stateName]) return null

  const stateOverrides = group[stateName]

  // Direct override for this part
  if (stateOverrides[partId]) return stateOverrides[partId]

  // "_rest" override for unmentioned children
  if (stateOverrides['_rest'] && !stateOverrides[partId]) {
    const mentionedIds = Object.keys(stateOverrides).filter(k => k !== '_rest')
    if (!mentionedIds.includes(partId)) {
      return stateOverrides['_rest']
    }
  }

  return null
}

// ─── Immutable Tree Updates ───────────────────────────────────────────────────

/** Update a node at a given path. Returns new nodes array. */
export function updateNodeAtPath(
  nodes: SceneNode[],
  path: string,
  updater: (node: SceneNode) => SceneNode,
): SceneNode[] {
  const parts = path.split('.')
  if (parts.length === 1) {
    return nodes.map(n => n.id === parts[0] ? updater(n) : n)
  }
  return nodes.map(n => {
    if (n.id === parts[0] && n.type === 'group') {
      return { ...n, children: updateNodeAtPath(n.children, parts.slice(1).join('.'), updater) }
    }
    return n
  })
}

/** Update a PartNode at a path with a partial patch. */
export function patchPartAtPath(
  nodes: SceneNode[],
  path: string,
  patch: Partial<PartNode>,
): SceneNode[] {
  return updateNodeAtPath(nodes, path, node => {
    if (node.type !== 'part') return node
    return { ...node, ...patch }
  })
}

/** Remove a node at a given path. */
export function removeNodeAtPath(nodes: SceneNode[], path: string): SceneNode[] {
  const parts = path.split('.')
  if (parts.length === 1) {
    return nodes.filter(n => n.id !== parts[0])
  }
  return nodes.map(n => {
    if (n.id === parts[0] && n.type === 'group') {
      return { ...n, children: removeNodeAtPath(n.children, parts.slice(1).join('.')) }
    }
    return n
  })
}

/** Add a node as a child at a given parent path. Empty parentPath = root level. */
export function addNodeAtPath(nodes: SceneNode[], parentPath: string, newNode: SceneNode): SceneNode[] {
  if (!parentPath) return [...nodes, newNode]
  const parts = parentPath.split('.')
  return nodes.map(n => {
    if (n.id === parts[0] && n.type === 'group') {
      if (parts.length === 1) {
        return { ...n, children: [...n.children, newNode] }
      }
      return { ...n, children: addNodeAtPath(n.children, parts.slice(1).join('.'), newNode) }
    }
    return n
  })
}

// ─── State Queries ────────────────────────────────────────────────────────────

/**
 * Get the states for a node or its nearest ancestor that has states.
 * Used to show the state panel when selecting a node.
 */
export function getStatesForPath(
  nodes: SceneNode[],
  path: string,
): { ownerPath: string; states: NonNullable<SceneNode['states']> }[] {
  const result: { ownerPath: string; states: NonNullable<SceneNode['states']> }[] = []

  // Check the node itself and walk up
  const pathParts = path.split('.')
  for (let i = pathParts.length; i >= 1; i--) {
    const checkPath = pathParts.slice(0, i).join('.')
    const node = findNodeByPath(nodes, checkPath)
    if (node?.states && Object.keys(node.states).length > 0) {
      result.push({ ownerPath: checkPath, states: node.states })
    }
  }

  return result
}

/**
 * Get all assets referenced by a state group's overrides.
 * Used to show state thumbnails in the UI.
 */
export function getStateAssets(
  owner: SceneNode,
  groupName: string,
): Record<string, string | undefined> {
  const group = owner.states?.[groupName]
  if (!group) return {}

  const result: Record<string, string | undefined> = {}
  for (const [stateName, overrides] of Object.entries(group)) {
    // Find the first asset override in this state
    for (const override of Object.values(overrides)) {
      if (override.asset) {
        result[stateName] = override.asset
        break
      }
    }
    if (!result[stateName]) result[stateName] = undefined
  }
  return result
}

/** Get the asset to display for a part given active states. */
export function getResolvedAsset(
  nodes: SceneNode[],
  partPath: string,
  activeStates: ActiveStates,
): string | undefined {
  const node = findNodeByPath(nodes, partPath)
  if (!node || node.type !== 'part') return undefined
  const overrides = collectOverrides(node.id, partPath, nodes, activeStates)
  return overrides.asset ?? node.asset
}
