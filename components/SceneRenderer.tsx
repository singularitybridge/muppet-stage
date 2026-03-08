'use client'

import type { SceneConfig, ScenePuppetState, ActiveStates, ResolvedPart } from '@/lib/scene-types'
import { flattenTree } from '@/lib/scene-utils'
import { useSceneRig } from '@/lib/use-scene-rig'

interface SceneRendererProps {
  config: SceneConfig
  state: ScenePuppetState
  assetBase: string
}

function pivotOrigin(pivot?: [number, number]): string {
  const p = pivot || [0.5, 0.5]
  return `${p[0] * 100}% ${p[1] * 100}%`
}

export default function SceneRenderer({ config, state, assetBase }: SceneRendererProps) {
  const rig = useSceneRig(state)

  // Build active states from puppet state
  const activeStates: ActiveStates = {}

  // Map emotion → expression state on cat.head
  if (state.emotion && state.emotion !== 'neutral') {
    if (!activeStates['cat.head']) activeStates['cat.head'] = {}
    activeStates['cat.head'].expression = state.emotion
  }

  // Map mouth shape → mouth state on cat.head
  if (state.mouthShape) {
    if (!activeStates['cat.head']) activeStates['cat.head'] = {}
    activeStates['cat.head'].mouth = state.mouthShape
  }

  // Map background variant
  if (state.bgVariant && state.bgVariant !== 'default') {
    activeStates['background'] = { scene: state.bgVariant }
  }

  // Flatten tree with active states applied
  const parts = flattenTree(config, activeStates)

  // Find body and legs parts for rig anchoring
  const bodyPart = parts.find(p => p.id === 'body')
  const legsPart = parts.find(p => p.id === 'legs')

  if (!bodyPart || !legsPart) {
    return <FlatRender parts={parts} state={state} assetBase={assetBase} canvasW={config.canvas.width} canvasH={config.canvas.height} />
  }

  // Body pivot in canvas coordinates → rig rotation center
  const bp = bodyPart.pivot || [0.5, 0.5]
  const pivotX = bodyPart.x + bodyPart.width * bp[0]
  const pivotY = bodyPart.y + bodyPart.height * bp[1]

  // Categorize visible parts
  const bgParts: ResolvedPart[] = []
  const behindLegs: ResolvedPart[] = []
  const aboveLegs: ResolvedPart[] = []

  for (const part of parts) {
    if (!part.visible) continue
    if (part.path === 'background') bgParts.push(part)
    else if (part.id === 'legs') { /* rendered separately */ }
    else if (part.z < legsPart.z) behindLegs.push(part)
    else aboveLegs.push(part)
  }

  // Per-part rig transform
  function partTransform(part: ResolvedPart): string {
    if (part.id === 'face' || part.parentPath === 'cat.head') return rig.head
    if (part.id === 'tail') return rig.tail
    if (part.id === 'body') return rig.bodyImg
    return ''
  }

  // Render a rig group: wrapper with body-sway, children with own transforms
  function renderRigGroup(groupParts: ResolvedPart[], groupZ: number) {
    if (groupParts.length === 0) return null

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const p of groupParts) {
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x + p.width); maxY = Math.max(maxY, p.y + p.height)
    }
    const w = maxX - minX, h = maxY - minY

    const ox = (pivotX - minX) / w * 100
    const oy = (pivotY - minY) / h * 100

    return (
      <div
        style={{
          position: 'absolute',
          left: minX + state.x,
          top: minY,
          width: w,
          height: h,
          zIndex: groupZ,
          transformOrigin: `${ox}% ${oy}%`,
          transform: rig.rig,
          willChange: 'transform',
        }}
      >
        {groupParts.map(part => (
          <img
            key={part.path}
            src={`${assetBase}/${part.asset}`}
            alt={part.id}
            draggable={false}
            style={{
              position: 'absolute',
              left: part.x - minX,
              top: part.y - minY,
              width: part.width,
              height: part.height,
              zIndex: part.z,
              pointerEvents: 'none',
              transformOrigin: pivotOrigin(part.pivot),
              transform: partTransform(part),
              willChange: 'transform',
            }}
          />
        ))}
      </div>
    )
  }

  return (
    <div
      className="relative overflow-hidden"
      style={{ width: config.canvas.width, height: config.canvas.height }}
    >
      {/* Background */}
      {bgParts.map(part => (
        <img
          key={part.path}
          src={`${assetBase}/${part.asset}`}
          alt={part.id}
          draggable={false}
          style={{
            position: 'absolute',
            left: part.x, top: part.y,
            width: part.width, height: part.height,
            zIndex: part.z, pointerEvents: 'none',
          }}
        />
      ))}

      {/* Behind-legs rig group (tail) */}
      {behindLegs.length > 0 && renderRigGroup(behindLegs, Math.min(...behindLegs.map(p => p.z)))}

      {/* Legs — grounded, independent of rig sway */}
      <img
        src={`${assetBase}/${legsPart.asset}`}
        alt="legs"
        draggable={false}
        style={{
          position: 'absolute',
          left: legsPart.x + state.x,
          top: legsPart.y,
          width: legsPart.width,
          height: legsPart.height,
          zIndex: legsPart.z,
          pointerEvents: 'none',
          transformOrigin: pivotOrigin(legsPart.pivot),
          transform: rig.legs,
          willChange: 'transform',
        }}
      />

      {/* Body + head rig group */}
      {aboveLegs.length > 0 && renderRigGroup(aboveLegs, Math.min(...aboveLegs.map(p => p.z)))}
    </div>
  )
}

// Flat fallback for scenes without body/legs rig
function FlatRender({ parts, state, assetBase, canvasW, canvasH }: {
  parts: ResolvedPart[]; state: ScenePuppetState; assetBase: string; canvasW: number; canvasH: number
}) {
  return (
    <div className="relative overflow-hidden" style={{ width: canvasW, height: canvasH }}>
      {parts.map(part => {
        if (!part.visible) return null
        const isCatPart = part.path.startsWith('cat.')
        return (
          <img
            key={part.path}
            src={`${assetBase}/${part.asset}`}
            alt={part.id}
            draggable={false}
            style={{
              position: 'absolute',
              left: part.x + (isCatPart ? state.x : 0),
              top: part.y,
              width: part.width, height: part.height,
              zIndex: part.z, pointerEvents: 'none',
              transformOrigin: pivotOrigin(part.pivot),
            }}
          />
        )
      })}
    </div>
  )
}
