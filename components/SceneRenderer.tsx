'use client'

import type { SceneConfig, SceneLayer, ScenePuppetState } from '@/lib/scene-types'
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

  // Resolve head asset: mouth shape > emotion > default
  const headAsset = state.mouthShape && config.mouthVariants[state.mouthShape]
    ? config.mouthVariants[state.mouthShape]
    : config.headVariants[state.emotion] || config.headVariants['neutral'] || 'cat-head.png'

  // Resolve background variant
  const bgAsset = state.bgVariant && config.bgVariants?.[state.bgVariant]
    ? config.bgVariants[state.bgVariant]
    : undefined

  // Find rig anchor layers
  const bodyLayer = config.layers.find(l => l.id === 'body' && l.role === 'character')
  const legsLayer = config.layers.find(l => l.id === 'legs' && l.role === 'character')

  // No body/legs → flat render (generic scenes without rig)
  if (!bodyLayer || !legsLayer) {
    return <FlatRender config={config} state={state} assetBase={assetBase} headAsset={headAsset} bgAsset={bgAsset} />
  }

  // Body pivot in canvas coordinates → rig rotation center
  const bp = bodyLayer.pivot || [0.5, 0.5]
  const pivotX = bodyLayer.x + bodyLayer.width * bp[0]
  const pivotY = bodyLayer.y + bodyLayer.height * bp[1]

  // Categorize visible layers
  const sorted = [...config.layers].filter(l => l.visible).sort((a, b) => a.z - b.z)
  const bgLayers: SceneLayer[] = []
  const behindLegs: SceneLayer[] = []
  const aboveLegs: SceneLayer[] = []

  for (const layer of sorted) {
    if (layer.role === 'background') bgLayers.push(layer)
    else if (layer.id === 'legs') { /* rendered separately */ }
    else if (layer.z < legsLayer.z) behindLegs.push(layer)
    else aboveLegs.push(layer)
  }

  function assetFor(layer: SceneLayer): string {
    if (layer.role === 'head') return headAsset
    if (layer.role === 'background' && bgAsset) return bgAsset
    return layer.asset
  }

  // Per-part rig transform (additive to wrapper)
  function partTransform(layer: SceneLayer): string {
    if (layer.role === 'head') return rig.head
    if (layer.id === 'tail') return rig.tail
    if (layer.id === 'body') return rig.bodyImg
    return ''
  }

  // Render a rig group: wrapper with body-sway, children with own transforms
  function renderRigGroup(layers: SceneLayer[], groupZ: number) {
    if (layers.length === 0) return null

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const l of layers) {
      minX = Math.min(minX, l.x); minY = Math.min(minY, l.y)
      maxX = Math.max(maxX, l.x + l.width); maxY = Math.max(maxY, l.y + l.height)
    }
    const w = maxX - minX, h = maxY - minY

    // Body pivot relative to this wrapper → transform-origin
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
        {layers.map(layer => (
          <img
            key={layer.id}
            src={`${assetBase}/${assetFor(layer)}`}
            alt={layer.id}
            draggable={false}
            style={{
              position: 'absolute',
              left: layer.x - minX,
              top: layer.y - minY,
              width: layer.width,
              height: layer.height,
              zIndex: layer.z,
              pointerEvents: 'none',
              transformOrigin: pivotOrigin(layer.pivot),
              transform: partTransform(layer),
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
      {bgLayers.map(layer => (
        <img
          key={layer.id}
          src={`${assetBase}/${assetFor(layer)}`}
          alt={layer.id}
          draggable={false}
          style={{
            position: 'absolute',
            left: layer.x, top: layer.y,
            width: layer.width, height: layer.height,
            zIndex: layer.z, pointerEvents: 'none',
          }}
        />
      ))}

      {/* Behind-legs rig group (tail) — inherits body sway */}
      {behindLegs.length > 0 && renderRigGroup(behindLegs, Math.min(...behindLegs.map(l => l.z)))}

      {/* Legs — grounded, independent of rig sway */}
      <img
        src={`${assetBase}/${legsLayer.asset}`}
        alt="legs"
        draggable={false}
        style={{
          position: 'absolute',
          left: legsLayer.x + state.x,
          top: legsLayer.y,
          width: legsLayer.width,
          height: legsLayer.height,
          zIndex: legsLayer.z,
          pointerEvents: 'none',
          transformOrigin: pivotOrigin(legsLayer.pivot),
          transform: rig.legs,
          willChange: 'transform',
        }}
      />

      {/* Body + head rig group — inherits body sway */}
      {aboveLegs.length > 0 && renderRigGroup(aboveLegs, Math.min(...aboveLegs.map(l => l.z)))}
    </div>
  )
}

// Flat fallback for scenes without body/legs rig
function FlatRender({ config, state, assetBase, headAsset, bgAsset }: {
  config: SceneConfig; state: ScenePuppetState; assetBase: string; headAsset: string; bgAsset?: string
}) {
  const sorted = [...config.layers].sort((a, b) => a.z - b.z)
  return (
    <div className="relative overflow-hidden" style={{ width: config.canvas.width, height: config.canvas.height }}>
      {sorted.map(layer => {
        if (!layer.visible) return null
        let asset = layer.asset
        if (layer.role === 'head') asset = headAsset
        if (layer.role === 'background' && bgAsset) asset = bgAsset
        const isChar = layer.role === 'character' || layer.role === 'head'
        return (
          <img
            key={layer.id}
            src={`${assetBase}/${asset}`}
            alt={layer.id}
            draggable={false}
            style={{
              position: 'absolute',
              left: layer.x + (isChar ? state.x : 0),
              top: layer.y,
              width: layer.width, height: layer.height,
              zIndex: layer.z, pointerEvents: 'none',
              transformOrigin: pivotOrigin(layer.pivot),
            }}
          />
        )
      })}
    </div>
  )
}
