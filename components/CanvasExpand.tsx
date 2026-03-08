'use client'

import { useRef, useCallback, useEffect, useState } from 'react'

export interface ExpandValues {
  top: number
  right: number
  bottom: number
  left: number
}

interface CanvasExpandProps {
  src: string
  value: ExpandValues
  onChange: (v: ExpandValues) => void
  resultSrc?: string | null
  maxHeight?: string
}

type Edge = 'top' | 'right' | 'bottom' | 'left'

export default function CanvasExpand({ src, value, onChange, resultSrc, maxHeight = 'calc(100vh - 220px)' }: CanvasExpandProps) {
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null)
  const [displayScale, setDisplayScale] = useState(1)
  const containerRef = useRef<HTMLDivElement>(null)
  const dragging = useRef<{ edge: Edge; startPos: number; startVal: number } | null>(null)

  useEffect(() => {
    const img = new Image()
    img.onload = () => setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight })
    img.src = src
  }, [src])

  useEffect(() => {
    if (!naturalSize || !containerRef.current) return
    const parent = containerRef.current.parentElement
    if (!parent) return
    const maxW = parent.clientWidth - 20
    const maxH = parseInt(maxHeight) || 600
    const totalNatW = naturalSize.w + value.left + value.right
    const totalNatH = naturalSize.h + value.top + value.bottom
    setDisplayScale(Math.min(maxW / totalNatW, maxH / totalNatH, 1))
  }, [naturalSize, value, maxHeight])

  const scale = displayScale

  const handlePointerDown = useCallback((edge: Edge, e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const pos = (edge === 'top' || edge === 'bottom') ? e.clientY : e.clientX
    dragging.current = { edge, startPos: pos, startVal: value[edge] }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }, [value])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    const d = dragging.current
    if (!d) return
    const pos = (d.edge === 'top' || d.edge === 'bottom') ? e.clientY : e.clientX
    let delta = pos - d.startPos
    if (d.edge === 'top' || d.edge === 'left') delta = -delta
    const newVal = Math.max(0, Math.round(d.startVal + delta / scale))
    onChange({ ...value, [d.edge]: newVal })
  }, [value, onChange, scale])

  const handlePointerUp = useCallback(() => {
    dragging.current = null
  }, [])

  // --- Early return AFTER all hooks ---
  if (!naturalSize) return null

  const imgW = naturalSize.w * scale
  const imgH = naturalSize.h * scale
  const padT = value.top * scale
  const padR = value.right * scale
  const padB = value.bottom * scale
  const padL = value.left * scale
  const totalW = imgW + padL + padR
  const totalH = imgH + padT + padB
  const hasExpand = value.top + value.right + value.bottom + value.left > 0

  const edgeHandle = (edge: Edge) => {
    const isVert = edge === 'top' || edge === 'bottom'
    const style: React.CSSProperties = { position: 'absolute', zIndex: 10 }

    if (edge === 'top') {
      Object.assign(style, { top: 0, left: padL, width: imgW, height: Math.max(padT, 14), cursor: 'ns-resize' })
    } else if (edge === 'bottom') {
      Object.assign(style, { bottom: 0, left: padL, width: imgW, height: Math.max(padB, 14), cursor: 'ns-resize' })
    } else if (edge === 'left') {
      Object.assign(style, { left: 0, top: padT, height: imgH, width: Math.max(padL, 14), cursor: 'ew-resize' })
    } else {
      Object.assign(style, { right: 0, top: padT, height: imgH, width: Math.max(padR, 14), cursor: 'ew-resize' })
    }

    return (
      <div
        key={edge}
        onPointerDown={e => handlePointerDown(edge, e)}
        className="flex items-center justify-center group"
        style={style}
      >
        {isVert ? (
          <div className="w-10 h-1.5 rounded-full bg-purple-400/40 group-hover:bg-purple-400/80 group-active:bg-purple-400 transition-colors" />
        ) : (
          <div className="h-10 w-1.5 rounded-full bg-purple-400/40 group-hover:bg-purple-400/80 group-active:bg-purple-400 transition-colors" />
        )}
      </div>
    )
  }

  const edgeLabel = (edge: Edge) => {
    const px = value[edge]
    if (px <= 0) return null
    const style: React.CSSProperties = { position: 'absolute', zIndex: 15 }

    if (edge === 'top') {
      Object.assign(style, { top: padT / 2, left: padL + imgW / 2, transform: 'translate(-50%, -50%)' })
    } else if (edge === 'bottom') {
      Object.assign(style, { bottom: padB / 2, left: padL + imgW / 2, transform: 'translate(-50%, 50%)' })
    } else if (edge === 'left') {
      Object.assign(style, { left: padL / 2, top: padT + imgH / 2, transform: 'translate(-50%, -50%)' })
    } else {
      Object.assign(style, { right: padR / 2, top: padT + imgH / 2, transform: 'translate(50%, -50%)' })
    }

    return (
      <div key={`label-${edge}`} className="text-[10px] text-purple-300/90 font-mono bg-black/70 px-1.5 py-0.5 rounded pointer-events-none" style={style}>
        {px}px
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="relative"
      style={{ width: totalW, height: totalH }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Expand area background */}
      {hasExpand && (
        <div
          className="absolute inset-0 rounded pointer-events-none"
          style={{
            background: 'repeating-conic-gradient(rgba(168,85,247,0.06) 0% 25%, rgba(168,85,247,0.02) 0% 50%) 0 0 / 10px 10px',
            border: '1.5px dashed rgba(168, 85, 247, 0.5)',
            zIndex: 0,
          }}
        />
      )}

      {/* Result image — fills the full expanded container */}
      {resultSrc && (
        <img
          src={resultSrc}
          alt="AI result"
          className="absolute inset-0 w-full h-full object-fill rounded"
          style={{ zIndex: 3 }}
          draggable={false}
        />
      )}

      {/* Original image — positioned inside the expand padding */}
      {!resultSrc && (
        <img
          src={src}
          alt="original"
          className="absolute"
          style={{ left: padL, top: padT, width: imgW, height: imgH, zIndex: 1 }}
          draggable={false}
        />
      )}

      {/* Image border */}
      {!resultSrc && (
        <div
          className="absolute pointer-events-none"
          style={{ left: padL, top: padT, width: imgW, height: imgH, border: '1px solid rgba(255,255,255,0.2)', zIndex: 2 }}
        />
      )}

      {/* Edge labels */}
      {!resultSrc && (['top', 'right', 'bottom', 'left'] as Edge[]).map(edgeLabel)}

      {/* Draggable handles */}
      {!resultSrc && (['top', 'right', 'bottom', 'left'] as Edge[]).map(edgeHandle)}
    </div>
  )
}
