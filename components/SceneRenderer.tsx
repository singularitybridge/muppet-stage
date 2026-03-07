'use client'

import type { SceneConfig, ScenePuppetState } from '@/lib/scene-types'

interface SceneRendererProps {
  config: SceneConfig
  state: ScenePuppetState
  assetBase: string
}

export default function SceneRenderer({ config, state, assetBase }: SceneRendererProps) {
  const sortedLayers = [...config.layers].sort((a, b) => a.z - b.z)

  // Resolve which head image to show: mouth shape > emotion > default
  const headAsset = state.mouthShape && config.mouthVariants[state.mouthShape]
    ? config.mouthVariants[state.mouthShape]
    : config.headVariants[state.emotion] || config.headVariants['neutral'] || 'cat-head.jpeg'

  // Resolve background
  const bgAsset = state.bgVariant && config.bgVariants?.[state.bgVariant]
    ? config.bgVariants[state.bgVariant]
    : undefined

  return (
    <div
      className="relative overflow-hidden"
      style={{
        width: config.canvas.width,
        height: config.canvas.height,
      }}
    >
      {sortedLayers.map(layer => {
        if (!layer.visible) return null

        // Determine asset — head layer swaps, bg layer can swap
        let asset = layer.asset
        if (layer.role === 'head') asset = headAsset
        if (layer.role === 'background' && bgAsset) asset = bgAsset

        // Character layers shift horizontally with state.x
        const isCharacter = layer.role === 'character' || layer.role === 'head'
        const xOffset = isCharacter ? state.x : 0

        return (
          <img
            key={layer.id}
            src={`${assetBase}/${asset}`}
            alt={layer.id}
            draggable={false}
            style={{
              position: 'absolute',
              left: layer.x + xOffset,
              top: layer.y,
              width: layer.width,
              height: layer.height,
              zIndex: layer.z,
              pointerEvents: 'none',
            }}
          />
        )
      })}
    </div>
  )
}
