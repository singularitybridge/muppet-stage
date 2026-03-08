'use client'

import type { SceneConfig, ScenePuppetState, ResolvedPart } from '@/lib/scene-types'
import { flattenTree } from '@/lib/scene-utils'
import { useActorRig } from '@/lib/use-actor-rig'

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
  const actorRig = useActorRig(state)

  // Active states are now provided by actor behaviors — no hardcoded mappings
  const parts = flattenTree(config, actorRig.activeStates)

  if (actorRig.groups.length === 0) {
    return <FlatRender parts={parts} actorRig={actorRig} assetBase={assetBase} canvasW={config.canvas.width} canvasH={config.canvas.height} />
  }

  // Build a set of all part IDs claimed by groups
  const groupedPartIds = new Set<string>()
  for (const group of actorRig.groups) {
    for (const id of group.partIds) groupedPartIds.add(id)
  }

  // Ungrouped parts rendered flat (background, etc.)
  const ungroupedParts = parts.filter(p => p.visible && !groupedPartIds.has(p.id))

  return (
    <div
      className="relative overflow-hidden"
      style={{ width: config.canvas.width, height: config.canvas.height }}
    >
      {ungroupedParts.map(part => (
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

      {actorRig.groups.map(group => {
        const groupParts = parts.filter(p => p.visible && group.partIds.includes(p.id))
        if (groupParts.length === 0) return null

        const offset = group.offset || { x: 0, y: 0 }

        if (group.independent) {
          return groupParts.map(part => (
            <img
              key={part.path}
              src={`${assetBase}/${part.asset}`}
              alt={part.id}
              draggable={false}
              style={{
                position: 'absolute',
                left: part.x + offset.x,
                top: part.y + offset.y,
                width: part.width,
                height: part.height,
                zIndex: part.z,
                pointerEvents: 'none',
                transformOrigin: pivotOrigin(part.pivot),
                transform: actorRig.transforms[part.id] || '',
                willChange: 'transform',
              }}
            />
          ))
        }

        // Grouped parts — compute bounding box
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
        for (const p of groupParts) {
          minX = Math.min(minX, p.x); minY = Math.min(minY, p.y)
          maxX = Math.max(maxX, p.x + p.width); maxY = Math.max(maxY, p.y + p.height)
        }
        const w = maxX - minX, h = maxY - minY

        // Compute transform origin from pivot part (if declared)
        let originStr = group.wrapperOrigin
        if (!originStr && group.pivotPartId) {
          const pivotPart = groupParts.find(p => p.id === group.pivotPartId)
            || parts.find(p => p.id === group.pivotPartId)
          if (pivotPart) {
            const pp = pivotPart.pivot || [0.5, 0.5]
            const px = pivotPart.x + pivotPart.width * pp[0]
            const py = pivotPart.y + pivotPart.height * pp[1]
            originStr = `${((px - minX) / w * 100).toFixed(2)}% ${((py - minY) / h * 100).toFixed(2)}%`
          }
        }

        return (
          <div
            key={group.name}
            style={{
              position: 'absolute',
              left: minX + offset.x,
              top: minY + offset.y,
              width: w,
              height: h,
              zIndex: group.z,
              transformOrigin: originStr || '50% 50%',
              transform: group.wrapperTransform,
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
                  transform: actorRig.transforms[part.id] || '',
                  willChange: 'transform',
                }}
              />
            ))}
          </div>
        )
      })}
    </div>
  )
}

// Flat fallback — fully generic, no actor-specific references
function FlatRender({ parts, actorRig, assetBase, canvasW, canvasH }: {
  parts: ResolvedPart[]
  actorRig: ReturnType<typeof useActorRig>
  assetBase: string
  canvasW: number
  canvasH: number
}) {
  return (
    <div className="relative overflow-hidden" style={{ width: canvasW, height: canvasH }}>
      {parts.map(part => {
        if (!part.visible) return null
        return (
          <img
            key={part.path}
            src={`${assetBase}/${part.asset}`}
            alt={part.id}
            draggable={false}
            style={{
              position: 'absolute',
              left: part.x,
              top: part.y,
              width: part.width, height: part.height,
              zIndex: part.z, pointerEvents: 'none',
              transformOrigin: pivotOrigin(part.pivot),
              transform: actorRig.transforms[part.id] || '',
            }}
          />
        )
      })}
    </div>
  )
}
