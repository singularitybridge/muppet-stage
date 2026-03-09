'use client'

import { useRef, useEffect } from 'react'
import type { SceneConfig, ScenePuppetState, ResolvedPart, CameraState } from '@/lib/scene-types'
import { flattenTree } from '@/lib/scene-utils'
import { useActorRig, type ActorRigResult } from '@/lib/use-actor-rig'

interface SceneRendererProps {
  config: SceneConfig
  state: ScenePuppetState
  assetBase: string
}

function pivotOrigin(pivot?: [number, number]): string {
  const p = pivot || [0.5, 0.5]
  return `${p[0] * 100}% ${p[1] * 100}%`
}

function isVideoAsset(asset: string): boolean {
  return /\.(mp4|webm|mov)$/i.test(asset)
}

/**
 * Video element that syncs playback with actor movement.
 * - loop videos: play while actor is moving, pause when stopped
 * - non-loop videos: play once on mount (standard behavior)
 */
function VideoElement({ src, loop, playing, style }: {
  src: string; loop: boolean; playing: boolean; style: React.CSSProperties
}) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || !loop) return
    if (playing) {
      el.play().catch(() => {})
    } else {
      el.pause()
    }
  }, [playing, loop])

  return (
    <video
      ref={ref}
      key={src}
      src={src}
      autoPlay={!loop}
      loop={loop}
      muted
      playsInline
      draggable={false}
      style={style}
    />
  )
}

function AssetElement({ src, alt, loop, playing, style }: {
  src: string; alt: string; loop?: boolean; playing?: boolean; style: React.CSSProperties
}) {
  if (isVideoAsset(src)) {
    return (
      <VideoElement
        src={src}
        loop={loop ?? false}
        playing={playing ?? true}
        style={style}
      />
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      style={style}
    />
  )
}

// ─── Camera ──────────────────────────────────────────────────────────────────

function getCameraTransform(
  camera: CameraState,
  parts: ResolvedPart[],
  actorRig: ActorRigResult,
  canvasW: number,
  canvasH: number,
): { transform: string; transition: string } {
  const transition = `transform ${camera.transitionMs}ms ease-in-out`

  if (camera.mode === 'fullFrame' || !camera.target) {
    return { transform: '', transition }
  }

  // Find the target actor's center by looking at its parts + group offset
  const targetParts = parts.filter(p =>
    p.path.startsWith(camera.target + '.') || p.parentPath === camera.target,
  )
  if (targetParts.length === 0) return { transform: '', transition }

  // Find the group offset for this actor's parts
  let offsetX = 0, offsetY = 0
  for (const group of actorRig.groups) {
    if (group.partIds.some(id => targetParts.find(p => p.id === id))) {
      offsetX = group.offset?.x ?? 0
      offsetY = group.offset?.y ?? 0
      break
    }
  }

  // Prefer head parts for camera centering (focus on face, not body center)
  const headParts = targetParts.filter(p =>
    p.path.startsWith(camera.target + '.head.') || p.parentPath === camera.target + '.head'
  )
  const centerParts = headParts.length > 0 ? headParts : targetParts

  // Compute center of selected parts (with offset)
  let sumX = 0, sumY = 0
  for (const p of centerParts) {
    sumX += p.x + p.width / 2 + offsetX
    sumY += p.y + p.height / 2 + offsetY
  }
  const cx = sumX / centerParts.length
  const cy = sumY / centerParts.length

  // Camera transform: scale then translate so target is centered in viewport
  // With transform: scale(z) translate(tx, ty):
  //   point (cx, cy) → ((cx + tx) * z, (cy + ty) * z)
  //   we want this = (canvasW/2, canvasH/2)
  //   so tx = canvasW/(2*z) - cx, ty = canvasH/(2*z) - cy
  const z = camera.zoom
  const tx = canvasW / (2 * z) - cx
  const ty = canvasH / (2 * z) - cy

  return {
    transform: `scale(${z}) translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`,
    transition,
  }
}

// ─── Main Renderer ───────────────────────────────────────────────────────────

/** Check if a part's video should be playing based on its actor's movement state */
function isPartPlaying(part: ResolvedPart, movingActors: Record<string, boolean>): boolean {
  if (!part.loop) return true  // non-loop videos always play once
  const actor = part.path.split('.')[0]
  return !!movingActors[actor]
}

export default function SceneRenderer({ config, state, assetBase }: SceneRendererProps) {
  const actorRig = useActorRig(state)
  const parts = flattenTree(config, actorRig.activeStates)
  const { movingActors } = state

  const camera = getCameraTransform(
    state.camera,
    parts,
    actorRig,
    config.canvas.width,
    config.canvas.height,
  )

  if (actorRig.groups.length === 0) {
    return (
      <div className="relative overflow-hidden" style={{ width: config.canvas.width, height: config.canvas.height }}>
        <div style={{ transformOrigin: '0 0', transform: camera.transform, transition: camera.transition }}>
          <FlatRender parts={parts} actorRig={actorRig} movingActors={movingActors} assetBase={assetBase} canvasW={config.canvas.width} canvasH={config.canvas.height} />
        </div>
      </div>
    )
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
      <div style={{ width: config.canvas.width, height: config.canvas.height, transformOrigin: '0 0', transform: camera.transform, transition: camera.transition }}>
        {ungroupedParts.map(part => (
          <AssetElement
            key={part.path}
            src={`${assetBase}/${part.asset}`}
            alt={part.id}
            loop={part.loop}
            playing={isPartPlaying(part, movingActors)}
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
              <AssetElement
                key={part.path}
                src={`${assetBase}/${part.asset}`}
                alt={part.id}
                loop={part.loop}
                playing={isPartPlaying(part, movingActors)}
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
                <AssetElement
                  key={part.path}
                  src={`${assetBase}/${part.asset}`}
                  alt={part.id}
                  loop={part.loop}
                  playing={isPartPlaying(part, movingActors)}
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
    </div>
  )
}

// Flat fallback — fully generic, no actor-specific references
function FlatRender({ parts, actorRig, movingActors, assetBase, canvasW, canvasH }: {
  parts: ResolvedPart[]
  actorRig: ReturnType<typeof useActorRig>
  movingActors: Record<string, boolean>
  assetBase: string
  canvasW: number
  canvasH: number
}) {
  return (
    <div className="relative" style={{ width: canvasW, height: canvasH }}>
      {parts.map(part => {
        if (!part.visible) return null
        return (
          <AssetElement
            key={part.path}
            src={`${assetBase}/${part.asset}`}
            alt={part.id}
            loop={part.loop}
            playing={isPartPlaying(part, movingActors)}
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
