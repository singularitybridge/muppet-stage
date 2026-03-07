'use client'

import { useEffect, useState } from 'react'

type Emotion = 'neutral' | 'happy' | 'surprised' | 'thinking' | 'excited'

interface PuppetControls {
  mouthOpen: number
  lookDir: { x: number; y: number }
  headTilt: number
  emotion: Emotion
  blink: boolean
}

// ─── The General ───────────────────────────────────────────────────────────────
// Chibi military strongman — big square head, stubby body, bold outlines
function GeneralPuppet({ mouthOpen, lookDir, headTilt, emotion, blink }: PuppetControls) {
  const px = lookDir.x * 5
  const py = lookDir.y * 3
  const browLift = emotion === 'surprised' ? -6 : emotion === 'happy' ? -3 : emotion === 'excited' ? -5 : emotion === 'thinking' ? -2 : 0
  const browTiltL = emotion === 'thinking' ? 4 : 0
  const jawDrop = mouthOpen * 14
  const S = '#2A2A2A' // stroke color
  const SW = 2.5       // stroke width

  return (
    <svg viewBox="0 0 160 200" width={160} height={200} style={{ overflow: 'visible' }}>
      {/* ── Legs ── */}
      <rect x={50} y={164} width={18} height={28} rx={4} fill="#1A1A1A" stroke={S} strokeWidth={SW} />
      <rect x={92} y={164} width={18} height={28} rx={4} fill="#1A1A1A" stroke={S} strokeWidth={SW} />
      {/* Boots */}
      <rect x={44} y={186} width={28} height={12} rx={6} fill="#1A1A1A" stroke={S} strokeWidth={SW} />
      <rect x={88} y={186} width={28} height={12} rx={6} fill="#1A1A1A" stroke={S} strokeWidth={SW} />

      {/* ── Body ── */}
      <rect x={36} y={118} width={88} height={52} rx={10} fill="#6A7A42" stroke={S} strokeWidth={SW} />
      {/* Coat center seam */}
      <line x1={80} y1={124} x2={80} y2={168} stroke="#4A5A2A" strokeWidth={1} opacity={0.5} />

      {/* Sash */}
      <line x1={48} y1={122} x2={106} y2={168} stroke="#D04060" strokeWidth={8} strokeLinecap="round" />

      {/* Buttons */}
      {[134, 146, 158].map(y => (
        <circle key={y} cx={80} cy={y} r={3.5} fill="#E8C85C" stroke="#B8982C" strokeWidth={1} />
      ))}

      {/* Belt */}
      <rect x={36} y={162} width={88} height={8} rx={3} fill="#2A2A1A" stroke={S} strokeWidth={1.5} />
      <rect x={72} y={160} width={16} height={12} rx={2} fill="#E8C85C" stroke="#B8982C" strokeWidth={1} />

      {/* Epaulettes */}
      <rect x={24} y={116} width={28} height={10} rx={5} fill="#E8C85C" stroke="#B8982C" strokeWidth={1.5} />
      <rect x={108} y={116} width={28} height={10} rx={5} fill="#E8C85C" stroke="#B8982C" strokeWidth={1.5} />
      {/* Tassels */}
      {[0,1,2].map(i => <rect key={`tl${i}`} x={28+i*8} y={126} width={4} height={8} rx={2} fill="#C9A84C" />)}
      {[0,1,2].map(i => <rect key={`tr${i}`} x={112+i*8} y={126} width={4} height={8} rx={2} fill="#C9A84C" />)}

      {/* Medals */}
      <circle cx={56} cy={138} r={5} fill="#D04040" stroke="#A03030" strokeWidth={1.5} />
      <circle cx={68} cy={142} r={4} fill="#4488BB" stroke="#3366AA" strokeWidth={1} />
      <circle cx={96} cy={138} r={4.5} fill="#44AA55" stroke="#338844" strokeWidth={1} />

      {/* ── Arms ── */}
      <rect x={16} y={122} width={22} height={38} rx={8} fill="#6A7A42" stroke={S} strokeWidth={SW} />
      <rect x={122} y={122} width={22} height={38} rx={8} fill="#6A7A42" stroke={S} strokeWidth={SW} />
      {/* Gloves */}
      <circle cx={27} cy={164} r={10} fill="#F5F0E8" stroke={S} strokeWidth={SW} />
      <circle cx={133} cy={164} r={10} fill="#F5F0E8" stroke={S} strokeWidth={SW} />

      {/* ── Collar ── */}
      <rect x={44} y={112} width={72} height={12} rx={6} fill="#5A6A3A" stroke={S} strokeWidth={1.5} />

      {/* ── Head group ── */}
      <g transform={`rotate(${headTilt}, 80, 70)`}>
        {/* Neck */}
        <rect x={68} y={102} width={24} height={14} rx={6} fill="#F0C8A0" stroke={S} strokeWidth={SW} />

        {/* Ears */}
        <ellipse cx={20} cy={64} rx={10} ry={12} fill="#D4A574" stroke={S} strokeWidth={SW} />
        <ellipse cx={140} cy={64} rx={10} ry={12} fill="#D4A574" stroke={S} strokeWidth={SW} />

        {/* Head — big rounded square */}
        <rect x={26} y={24} width={108} height={86} rx={24} fill="#F0C8A0" stroke={S} strokeWidth={SW} />

        {/* ── Military Cap ── */}
        <rect x={22} y={12} width={116} height={28} rx={14} fill="#7A8A52" stroke={S} strokeWidth={SW} />
        {/* Cap brim */}
        <rect x={18} y={32} width={124} height={10} rx={5} fill="#4A5A2A" stroke={S} strokeWidth={1.5} />
        {/* Badge */}
        <circle cx={80} cy={22} r={8} fill="#E8C85C" stroke="#B8982C" strokeWidth={1.5} />
        <path d="M 77 22 L 80 16 L 83 22 L 80 28 Z" fill="#D4B84C" />

        {/* ── Eyes — big and round ── */}
        {/* Left */}
        <circle cx={58} cy={62} r={16} fill="#FFF" stroke={S} strokeWidth={SW} />
        {blink ? (
          <line x1={44} y1={62} x2={72} y2={62} stroke={S} strokeWidth={3} strokeLinecap="round" />
        ) : (
          <>
            <circle cx={58 + px} cy={62 + py} r={8} fill="#222" />
            <circle cx={58 + px + 3} cy={62 + py - 3} r={3} fill="#FFF" />
          </>
        )}
        {/* Right */}
        <circle cx={102} cy={62} r={16} fill="#FFF" stroke={S} strokeWidth={SW} />
        {blink ? (
          <line x1={88} y1={62} x2={116} y2={62} stroke={S} strokeWidth={3} strokeLinecap="round" />
        ) : (
          <>
            <circle cx={102 + px} cy={62 + py} r={8} fill="#222" />
            <circle cx={102 + px + 3} cy={62 + py - 3} r={3} fill="#FFF" />
          </>
        )}

        {/* ── Eyebrows ── */}
        <line
          x1={44} y1={44 + browLift + browTiltL} x2={72} y2={44 + browLift}
          stroke={S} strokeWidth={4} strokeLinecap="round"
        />
        <line
          x1={88} y1={44 + browLift} x2={116} y2={44 + browLift}
          stroke={S} strokeWidth={4} strokeLinecap="round"
        />

        {/* ── Nose ── */}
        <ellipse cx={80} cy={76} rx={8} ry={6} fill="#D4A574" stroke={S} strokeWidth={1.5} />

        {/* ── Mustache ── */}
        <path d="M 56 84 Q 68 90 80 86 Q 92 90 104 84 Q 100 96 80 94 Q 60 96 56 84 Z" fill="#222" stroke={S} strokeWidth={1.5} />

        {/* ── Mouth ── */}
        {mouthOpen > 0.02 ? (
          <g>
            <rect x={64} y={98} width={32} height={jawDrop + 2} rx={4} fill="#6B1A1A" stroke={S} strokeWidth={SW} />
            <rect x={68} y={98} width={24} height={Math.min(4, jawDrop)} rx={2} fill="#F5F0E8" />
          </g>
        ) : (
          <line x1={64} y1={100} x2={96} y2={100} stroke={S} strokeWidth={2.5} strokeLinecap="round" />
        )}
      </g>
    </svg>
  )
}

// ─── The Flamboyant Leader ─────────────────────────────────────────────────────
// Eccentric chibi dictator — wild hair, white jacket, cape
function FlamboyantPuppet({ mouthOpen, lookDir, headTilt, emotion, blink }: PuppetControls) {
  const px = lookDir.x * 5
  const py = lookDir.y * 3
  const browLift = emotion === 'surprised' ? -6 : emotion === 'happy' ? -3 : emotion === 'excited' ? -5 : 0
  const jawDrop = mouthOpen * 14
  const S = '#2A2A2A'
  const SW = 2.5

  return (
    <svg viewBox="0 0 160 200" width={160} height={200} style={{ overflow: 'visible' }}>
      {/* ── Legs ── */}
      <rect x={52} y={164} width={16} height={28} rx={4} fill="#222" stroke={S} strokeWidth={SW} />
      <rect x={92} y={164} width={16} height={28} rx={4} fill="#222" stroke={S} strokeWidth={SW} />
      <rect x={46} y={186} width={26} height={12} rx={6} fill="#1A1A1A" stroke={S} strokeWidth={SW} />
      <rect x={88} y={186} width={26} height={12} rx={6} fill="#1A1A1A" stroke={S} strokeWidth={SW} />

      {/* ── Cape ── */}
      <path d="M 34 116 Q 20 160 28 198 L 132 198 Q 140 160 126 116 Z" fill="#E8C85C" stroke="#B8982C" strokeWidth={2} opacity={0.7} />

      {/* ── Body ── */}
      <rect x={38} y={118} width={84} height={52} rx={10} fill="#F0EDE8" stroke={S} strokeWidth={SW} />

      {/* Golden braids */}
      {[130, 142, 154].map(y => (
        <line key={y} x1={50} y1={y} x2={110} y2={y} stroke="#C9A84C" strokeWidth={2.5} strokeLinecap="round" opacity={0.5} />
      ))}

      {/* Belt */}
      <rect x={38} y={162} width={84} height={8} rx={3} fill="#1A1A1A" stroke={S} strokeWidth={1.5} />
      <rect x={72} y={160} width={16} height={12} rx={2} fill="#E8C85C" stroke="#B8982C" strokeWidth={1} />

      {/* Massive epaulettes */}
      <rect x={20} y={114} width={30} height={12} rx={6} fill="#E8C85C" stroke="#B8982C" strokeWidth={1.5} />
      <rect x={110} y={114} width={30} height={12} rx={6} fill="#E8C85C" stroke="#B8982C" strokeWidth={1.5} />
      {[0,1,2,3].map(i => <rect key={`tl${i}`} x={24+i*7} y={126} width={4} height={10} rx={2} fill="#C9A84C" />)}
      {[0,1,2,3].map(i => <rect key={`tr${i}`} x={114+i*7} y={126} width={4} height={10} rx={2} fill="#C9A84C" />)}

      {/* Absurd medals */}
      <circle cx={56} cy={134} r={6} fill="#C9A84C" stroke="#A08030" strokeWidth={1.5} />
      <circle cx={70} cy={138} r={4.5} fill="#DD4444" stroke="#BB2222" strokeWidth={1} />
      <circle cx={84} cy={134} r={5.5} fill="#4488CC" stroke="#3366AA" strokeWidth={1.5} />
      <circle cx={98} cy={138} r={4} fill="#44AA55" stroke="#338844" strokeWidth={1} />
      {/* Giant brooch */}
      <circle cx={108} cy={150} r={7} fill="#E8C85C" stroke="#B8982C" strokeWidth={1.5} />

      {/* ── Arms ── */}
      <rect x={18} y={122} width={22} height={36} rx={8} fill="#F0EDE8" stroke={S} strokeWidth={SW} />
      <rect x={120} y={122} width={22} height={36} rx={8} fill="#F0EDE8" stroke={S} strokeWidth={SW} />
      <circle cx={29} cy={162} r={10} fill="#F5F0E8" stroke={S} strokeWidth={SW} />
      <circle cx={131} cy={162} r={10} fill="#F5F0E8" stroke={S} strokeWidth={SW} />

      {/* ── Collar ── */}
      <rect x={46} y={112} width={68} height={12} rx={6} fill="#E0DDD8" stroke={S} strokeWidth={1.5} />

      {/* ── Head group ── */}
      <g transform={`rotate(${headTilt}, 80, 64)`}>
        <rect x={68} y={100} width={24} height={14} rx={6} fill="#F0C8A0" stroke={S} strokeWidth={SW} />

        {/* Ears */}
        <ellipse cx={22} cy={60} rx={10} ry={12} fill="#D4A574" stroke={S} strokeWidth={SW} />
        <ellipse cx={138} cy={60} rx={10} ry={12} fill="#D4A574" stroke={S} strokeWidth={SW} />

        {/* Head */}
        <rect x={28} y={22} width={104} height={84} rx={22} fill="#F0C8A0" stroke={S} strokeWidth={SW} />

        {/* ── Wild curly hair ── */}
        {[
          { cx: 44, cy: 18, r: 12 }, { cx: 62, cy: 12, r: 13 }, { cx: 80, cy: 8, r: 12 },
          { cx: 98, cy: 12, r: 13 }, { cx: 116, cy: 18, r: 12 },
          { cx: 34, cy: 30, r: 10 }, { cx: 126, cy: 30, r: 10 },
        ].map((c, i) => (
          <circle key={i} cx={c.cx} cy={c.cy} r={c.r} fill="#1A1A1A" stroke={S} strokeWidth={1.5} />
        ))}

        {/* Sunglasses pushed up on forehead */}
        <rect x={38} y={28} width={34} height={14} rx={7} fill="#333" stroke={S} strokeWidth={1.5} opacity={0.7} />
        <rect x={88} y={28} width={34} height={14} rx={7} fill="#333" stroke={S} strokeWidth={1.5} opacity={0.7} />
        <line x1={72} y1={35} x2={88} y2={35} stroke="#333" strokeWidth={2} />

        {/* ── Eyes ── */}
        <circle cx={58} cy={58} r={15} fill="#FFF" stroke={S} strokeWidth={SW} />
        {blink ? (
          <line x1={45} y1={58} x2={71} y2={58} stroke={S} strokeWidth={3} strokeLinecap="round" />
        ) : (
          <>
            <circle cx={58 + px} cy={58 + py} r={7} fill="#222" />
            <circle cx={58 + px + 2.5} cy={58 + py - 2.5} r={2.5} fill="#FFF" />
          </>
        )}
        <circle cx={102} cy={58} r={15} fill="#FFF" stroke={S} strokeWidth={SW} />
        {blink ? (
          <line x1={89} y1={58} x2={115} y2={58} stroke={S} strokeWidth={3} strokeLinecap="round" />
        ) : (
          <>
            <circle cx={102 + px} cy={58 + py} r={7} fill="#222" />
            <circle cx={102 + px + 2.5} cy={58 + py - 2.5} r={2.5} fill="#FFF" />
          </>
        )}

        {/* Eyebrows */}
        <line x1={44} y1={42 + browLift} x2={72} y2={42 + browLift} stroke={S} strokeWidth={4} strokeLinecap="round" />
        <line x1={88} y1={42 + browLift} x2={116} y2={42 + browLift} stroke={S} strokeWidth={4} strokeLinecap="round" />

        {/* Nose */}
        <ellipse cx={80} cy={72} rx={7} ry={5} fill="#D4A574" stroke={S} strokeWidth={1.5} />

        {/* Goatee + thin mustache */}
        <line x1={66} y1={82} x2={80} y2={86} stroke="#222" strokeWidth={2.5} strokeLinecap="round" />
        <line x1={94} y1={82} x2={80} y2={86} stroke="#222" strokeWidth={2.5} strokeLinecap="round" />
        <ellipse cx={80} cy={96} rx={6} ry={5} fill="#222" stroke={S} strokeWidth={1.5} />

        {/* Mouth */}
        {mouthOpen > 0.02 ? (
          <g>
            <rect x={66} y={88} width={28} height={jawDrop + 2} rx={4} fill="#6B1A1A" stroke={S} strokeWidth={SW} />
            <rect x={70} y={88} width={20} height={Math.min(4, jawDrop)} rx={2} fill="#F5F0E8" />
          </g>
        ) : (
          <line x1={66} y1={90} x2={94} y2={90} stroke={S} strokeWidth={2.5} strokeLinecap="round" />
        )}
      </g>
    </svg>
  )
}

// ─── The Politician ────────────────────────────────────────────────────────────
// Nervous suit-wearer — tall thin head, tiny eyes, dark suit
function PoliticianPuppet({ mouthOpen, lookDir, headTilt, emotion, blink }: PuppetControls) {
  const px = lookDir.x * 4
  const py = lookDir.y * 2.5
  const browLift = emotion === 'surprised' ? -5 : emotion === 'thinking' ? -2 : emotion === 'happy' ? -2 : 0
  const browTiltR = emotion === 'thinking' ? 4 : 0
  const jawDrop = mouthOpen * 12
  const S = '#2A2A2A'
  const SW = 2.5

  return (
    <svg viewBox="0 0 150 210" width={150} height={210} style={{ overflow: 'visible' }}>
      {/* ── Legs ── */}
      <rect x={46} y={172} width={16} height={30} rx={4} fill="#1E1E36" stroke={S} strokeWidth={SW} />
      <rect x={88} y={172} width={16} height={30} rx={4} fill="#1E1E36" stroke={S} strokeWidth={SW} />
      <rect x={40} y={196} width={26} height={12} rx={6} fill="#1A1A1A" stroke={S} strokeWidth={SW} />
      <rect x={84} y={196} width={26} height={12} rx={6} fill="#1A1A1A" stroke={S} strokeWidth={SW} />

      {/* ── Body / Suit ── */}
      <rect x={34} y={124} width={82} height={54} rx={8} fill="#2E2E4A" stroke={S} strokeWidth={SW} />

      {/* Lapels — V shape */}
      <path d="M 56 124 L 75 155 L 75 124 Z" fill="#262640" stroke={S} strokeWidth={1} />
      <path d="M 94 124 L 75 155 L 75 124 Z" fill="#262640" stroke={S} strokeWidth={1} />
      {/* White shirt */}
      <path d="M 62 124 L 75 152 L 88 124 Z" fill="#F0EDED" />
      {/* Red tie */}
      <path d="M 72 138 L 75 170 L 78 138 Z" fill="#CC3030" stroke="#992020" strokeWidth={1} />
      <path d="M 70 130 L 75 140 L 80 130 Z" fill="#CC3030" stroke="#992020" strokeWidth={1} />

      {/* Single medal */}
      <circle cx={54} cy={142} r={4.5} fill="#E8C85C" stroke="#B8982C" strokeWidth={1} />
      {/* Flag pin */}
      <rect x={94} y={134} width={8} height={4} rx={1} fill="#CC3030" />
      <rect x={94} y={138} width={8} height={4} rx={1} fill="#FFF" />
      <rect x={94} y={142} width={8} height={4} rx={1} fill="#222" />

      {/* ── Arms ── */}
      <rect x={16} y={128} width={20} height={36} rx={7} fill="#2E2E4A" stroke={S} strokeWidth={SW} />
      <rect x={114} y={128} width={20} height={36} rx={7} fill="#2E2E4A" stroke={S} strokeWidth={SW} />
      <circle cx={26} cy={168} r={9} fill="#F5F0E8" stroke={S} strokeWidth={SW} />
      <circle cx={124} cy={168} r={9} fill="#F5F0E8" stroke={S} strokeWidth={SW} />

      {/* ── Collar ── */}
      <rect x={42} y={118} width={66} height={12} rx={6} fill="#E0DDD8" stroke={S} strokeWidth={1.5} />

      {/* ── Head group ── */}
      <g transform={`rotate(${headTilt}, 75, 68)`}>
        {/* Neck — thin and long */}
        <rect x={64} y={106} width={22} height={16} rx={6} fill="#E8C0A0" stroke={S} strokeWidth={SW} />

        {/* Ears */}
        <ellipse cx={18} cy={60} rx={9} ry={12} fill="#D4A574" stroke={S} strokeWidth={SW} />
        <ellipse cx={132} cy={60} rx={9} ry={12} fill="#D4A574" stroke={S} strokeWidth={SW} />

        {/* Head — tall oval, slightly elongated */}
        <rect x={24} y={14} width={102} height={96} rx={28} fill="#E8C0A0" stroke={S} strokeWidth={SW} />

        {/* Receding hair */}
        <path d="M 30 42 Q 48 8 75 4 Q 102 8 120 42" fill="#2A2A2A" stroke={S} strokeWidth={1.5} />
        {/* Bald forehead — skin on top */}
        <path d="M 34 46 Q 52 22 75 18 Q 98 22 116 46" fill="#E8C0A0" />
        {/* Side hair */}
        <rect x={24} y={40} width={12} height={30} rx={6} fill="#2A2A2A" stroke={S} strokeWidth={1} />
        <rect x={114} y={40} width={12} height={30} rx={6} fill="#2A2A2A" stroke={S} strokeWidth={1} />

        {/* ── Eyes — small and nervous ── */}
        <circle cx={55} cy={58} r={13} fill="#FFF" stroke={S} strokeWidth={SW} />
        {blink ? (
          <line x1={44} y1={58} x2={66} y2={58} stroke={S} strokeWidth={3} strokeLinecap="round" />
        ) : (
          <>
            <circle cx={55 + px} cy={58 + py} r={5} fill="#222" />
            <circle cx={55 + px + 1.5} cy={58 + py - 1.5} r={2} fill="#FFF" />
          </>
        )}
        <circle cx={95} cy={58} r={13} fill="#FFF" stroke={S} strokeWidth={SW} />
        {blink ? (
          <line x1={84} y1={58} x2={106} y2={58} stroke={S} strokeWidth={3} strokeLinecap="round" />
        ) : (
          <>
            <circle cx={95 + px} cy={58 + py} r={5} fill="#222" />
            <circle cx={95 + px + 1.5} cy={58 + py - 1.5} r={2} fill="#FFF" />
          </>
        )}

        {/* Eyebrows — thin worried */}
        <line x1={44} y1={44 + browLift} x2={66} y2={42 + browLift} stroke={S} strokeWidth={3} strokeLinecap="round" />
        <line x1={84} y1={42 + browLift + browTiltR} x2={106} y2={44 + browLift} stroke={S} strokeWidth={3} strokeLinecap="round" />

        {/* Nose — long */}
        <ellipse cx={75} cy={74} rx={7} ry={8} fill="#D4A574" stroke={S} strokeWidth={1.5} />

        {/* Pencil mustache */}
        <rect x={60} y={84} width={30} height={3} rx={1.5} fill="#2A2A2A" />

        {/* Mouth */}
        {mouthOpen > 0.02 ? (
          <g>
            <rect x={62} y={90} width={26} height={jawDrop + 2} rx={4} fill="#6B1A1A" stroke={S} strokeWidth={SW} />
            <rect x={66} y={90} width={18} height={Math.min(3, jawDrop)} rx={1.5} fill="#F5F0E8" />
          </g>
        ) : (
          <line x1={62} y1={92} x2={88} y2={92} stroke={S} strokeWidth={2} strokeLinecap="round" />
        )}
      </g>
    </svg>
  )
}

// ─── Animated Wrapper ──────────────────────────────────────────────────────────
function AnimatedPuppet({ Puppet, label, subtitle }: { Puppet: React.ComponentType<PuppetControls>; label: string; subtitle: string }) {
  const [blink, setBlink] = useState(false)
  const [mouthOpen, setMouthOpen] = useState(0)
  const [emotion, setEmotion] = useState<Emotion>('neutral')
  const [lookDir, setLookDir] = useState({ x: 0, y: 0 })
  const [talking, setTalking] = useState(false)

  useEffect(() => {
    let t: NodeJS.Timeout
    const schedule = () => {
      t = setTimeout(() => {
        setBlink(true)
        setTimeout(() => { setBlink(false); schedule() }, 120)
      }, 2200 + Math.random() * 3500)
    }
    schedule()
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!talking) { setMouthOpen(0); return }
    let frame: number
    const start = performance.now()
    const animate = (t: number) => {
      const elapsed = (t - start) / 1000
      const v = Math.sin(elapsed * 11) * 0.38 + Math.sin(elapsed * 7.1) * 0.28 + Math.cos(elapsed * 14) * 0.12 + 0.22
      setMouthOpen(Math.max(0, Math.min(1, v)))
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [talking])

  useEffect(() => {
    const emotions: Emotion[] = ['neutral', 'happy', 'surprised', 'thinking', 'excited']
    let idx = 0
    const t = setInterval(() => {
      idx = (idx + 1) % emotions.length
      setEmotion(emotions[idx])
    }, 3000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const t = setInterval(() => {
      setLookDir({
        x: (Math.random() - 0.5) * 1.4,
        y: (Math.random() - 0.5) * 0.6,
      })
    }, 2000)
    return () => clearInterval(t)
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div>
        <h2 style={{ color: '#F0E8D8', fontSize: 17, fontWeight: 700, margin: 0, textAlign: 'center' }}>{label}</h2>
        <p style={{ color: '#706050', fontSize: 11, margin: '2px 0 0', textAlign: 'center' }}>{subtitle}</p>
      </div>
      <div style={{
        background: '#F0EDE8',
        borderRadius: 14,
        padding: '28px 24px 16px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.5)',
        minHeight: 260,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}>
        <Puppet
          mouthOpen={mouthOpen}
          lookDir={lookDir}
          headTilt={lookDir.x * 3.5}
          emotion={emotion}
          blink={blink}
        />
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={() => setTalking(!talking)}
          style={{
            padding: '7px 18px', borderRadius: 20, border: 'none', cursor: 'pointer',
            background: talking ? '#AA3333' : '#4A7A4A', color: '#fff', fontWeight: 600, fontSize: 12,
            boxShadow: '0 2px 6px rgba(0,0,0,0.2)', transition: 'all 0.2s',
          }}
        >
          {talking ? 'Stop' : 'Talk'}
        </button>
        <button
          onClick={() => setEmotion('surprised')}
          style={{
            padding: '7px 14px', borderRadius: 20, border: 'none', cursor: 'pointer',
            background: '#4A6A9A', color: '#fff', fontSize: 12,
            boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
          }}
        >
          Surprise!
        </button>
      </div>
      <div style={{ color: '#605040', fontSize: 11 }}>
        <span style={{ color: '#807060' }}>emotion:</span> <strong style={{ color: '#C0A080' }}>{emotion}</strong>
      </div>
    </div>
  )
}

// ─── Page ──────────────────────────────────────────────────────────────────────
export default function CharactersPage() {
  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(180deg, #2D2A25 0%, #1A1816 100%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '32px 20px',
      gap: 28,
      fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
    }}>
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ color: '#F0E8D8', fontSize: 24, fontWeight: 700, margin: 0, letterSpacing: '0.03em' }}>
          Character Design Lab
        </h1>
        <p style={{ color: '#706050', fontSize: 13, margin: '6px 0 0', maxWidth: 500 }}>
          Chibi-style SVG puppets — bold outlines, big heads, stubby limbs. Parametric mouth, eyes, emotions.
        </p>
        <a href="/" style={{ color: '#807060', fontSize: 12, textDecoration: 'none', borderBottom: '1px solid #504030' }}>
          Back to Stage
        </a>
      </div>

      <div style={{
        display: 'flex',
        gap: 32,
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-end',
      }}>
        <AnimatedPuppet Puppet={GeneralPuppet} label="The General" subtitle="Pompous military strongman" />
        <AnimatedPuppet Puppet={FlamboyantPuppet} label="The Flamboyant Leader" subtitle="Eccentric fashion dictator" />
        <AnimatedPuppet Puppet={PoliticianPuppet} label="The Politician" subtitle="Awkwardly stiff suit-wearer" />
      </div>
    </div>
  )
}
