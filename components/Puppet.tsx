'use client'

import { useEffect, useState } from 'react'
import type { Emotion } from '@/lib/use-director'

// ─── palette ──────────────────────────────────────────────────────────────────
const G     = '#72BF78'   // main green
const GD    = '#5AA060'   // dark green
const GL    = '#9AD49F'   // light green highlight
const RED   = '#D63B2E'   // mouth interior
const EW    = '#F5F5F0'   // eye white
const IRIS  = '#3A7FCC'   // iris blue
const DARK  = '#2A2A2A'   // outlines
const BROW  = '#3A5C3A'   // eyebrow color

// ─── emotion config ───────────────────────────────────────────────────────────
const BROWS: Record<Emotion, { liftL: number; liftR: number; curveL: number; curveR: number }> = {
  neutral:   { liftL: 0,   liftR: 0,   curveL: -3, curveR: -3 },
  happy:     { liftL: -6,  liftR: -6,  curveL: -9, curveR: -9 },
  surprised: { liftL: -14, liftR: -14, curveL: -6, curveR: -6 },
  thinking:  { liftL: -2,  liftR: -8,  curveL: -1, curveR: -5 },
  excited:   { liftL: -10, liftR: -10, curveL:-12, curveR:-12 },
}

interface PuppetProps {
  mouthOpen: number
  lookDir: { x: number; y: number }
  headTilt: number
  emotion: Emotion
  isWalking: boolean
  isTalking: boolean
}

export default function Puppet({ mouthOpen, lookDir, headTilt, emotion, isWalking }: PuppetProps) {
  const [blink, setBlink] = useState(false)

  // Random blink
  useEffect(() => {
    let t: NodeJS.Timeout
    const schedule = () => {
      t = setTimeout(() => {
        setBlink(true)
        setTimeout(() => { setBlink(false); schedule() }, 110)
      }, 2200 + Math.random() * 3800)
    }
    schedule()
    return () => clearTimeout(t)
  }, [])

  // Pupil offset — clamped to stay inside iris
  const px = lookDir.x * 7
  const py = lookDir.y * 5

  // Brow shape
  const br = BROWS[emotion]

  // Mouth path
  const jawDrop = mouthOpen * 32
  const mouthOpenPath = [
    `M 50 150`,
    `Q 100 143 150 150`,
    `L ${149 - mouthOpen * 2} ${150 + jawDrop}`,
    `Q 100 ${158 + jawDrop} ${51 + mouthOpen * 2} ${150 + jawDrop}`,
    `Z`,
  ].join(' ')

  const animClass = isWalking ? 'puppet-walk' : 'puppet-idle'

  return (
    <div className={animClass} style={{ display: 'inline-block', lineHeight: 0 }}>
      <svg
        viewBox="0 0 200 295"
        width={200}
        height={295}
        style={{ overflow: 'visible', display: 'block' }}
      >
        {/* ── Body ── */}
        <ellipse cx={100} cy={245} rx={48} ry={52} fill={GD} />

        {/* Collar ring */}
        <ellipse cx={100} cy={193} rx={38} ry={12} fill={G} />
        <ellipse cx={100} cy={191} rx={36} ry={9} fill={GL} opacity={0.35} />

        {/* ── Arms ── */}
        <path d="M 58 200 C 30 218 22 248 20 268" stroke={GD} strokeWidth={20} fill="none" strokeLinecap="round" />
        <circle cx={20} cy={270} r={11} fill={G} />
        <path d="M 142 200 C 170 218 178 248 180 268" stroke={GD} strokeWidth={20} fill="none" strokeLinecap="round" />
        <circle cx={180} cy={270} r={11} fill={G} />

        {/* ── Head group (tilts for lookAt) ── */}
        <g transform={`rotate(${headTilt}, 100, 140)`}>

          {/* Eye bumps — muppet protruding eyes */}
          <ellipse cx={69} cy={78} rx={26} ry={24} fill={G} />
          <ellipse cx={131} cy={78} rx={26} ry={24} fill={G} />

          {/* Head */}
          <ellipse cx={100} cy={112} rx={79} ry={74} fill={G} />
          <ellipse cx={100} cy={90} rx={64} ry={28} fill={GL} opacity={0.2} />

          {/* ── Mouth ── */}
          {mouthOpen > 0.02 && (
            <path d={mouthOpenPath} fill={RED} stroke={DARK} strokeWidth={1.8} strokeLinejoin="round" />
          )}
          {/* Upper lip cover — always on top of red */}
          <ellipse cx={100} cy={142} rx={56} ry={14} fill={G} />
          {/* Lip line */}
          <path
            d="M 50 150 Q 100 143 150 150"
            fill="none"
            stroke={DARK}
            strokeWidth={2.5}
            strokeLinecap="round"
          />

          {/* Nostrils */}
          <ellipse cx={91} cy={128} rx={5} ry={3.5} fill={GD} opacity={0.55} />
          <ellipse cx={109} cy={128} rx={5} ry={3.5} fill={GD} opacity={0.55} />

          {/* ── Eyes ── */}
          {/* Left */}
          <circle cx={69} cy={76} r={21} fill={EW} stroke={DARK} strokeWidth={1.5} />
          {blink
            ? <ellipse cx={69} cy={76} rx={21} ry={4} fill={G} />
            : <>
                <circle cx={69 + px} cy={76 + py} r={12} fill={IRIS} />
                <circle cx={69 + px} cy={76 + py} r={6.5} fill={DARK} />
                <circle cx={69 + px + 3.5} cy={76 + py - 3.5} r={2.5} fill={EW} />
              </>
          }

          {/* Right */}
          <circle cx={131} cy={76} r={21} fill={EW} stroke={DARK} strokeWidth={1.5} />
          {blink
            ? <ellipse cx={131} cy={76} rx={21} ry={4} fill={G} />
            : <>
                <circle cx={131 + px} cy={76 + py} r={12} fill={IRIS} />
                <circle cx={131 + px} cy={76 + py} r={6.5} fill={DARK} />
                <circle cx={131 + px + 3.5} cy={76 + py - 3.5} r={2.5} fill={EW} />
              </>
          }

          {/* ── Eyebrows ── */}
          <path
            d={`M 48 ${60 + br.liftL} Q 69 ${50 + br.liftL + br.curveL} 90 ${60 + br.liftL}`}
            fill="none" stroke={BROW} strokeWidth={4.5} strokeLinecap="round"
          />
          <path
            d={`M 110 ${60 + br.liftR} Q 131 ${50 + br.liftR + br.curveR} 152 ${60 + br.liftR}`}
            fill="none" stroke={BROW} strokeWidth={4.5} strokeLinecap="round"
          />

        </g>{/* end head group */}
      </svg>
    </div>
  )
}
