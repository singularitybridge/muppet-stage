'use client'

// A classic warm theater stage: wall, floor, a TV prop on the right.
// The stage is 960×540. Characters stand at y≈460 (floor level).

export const STAGE_W = 960
export const STAGE_H = 540
export const FLOOR_Y = 388   // where floor starts (px from top)
export const CHAR_FLOOR = 460 // character bottom sits here

// TV screen position (center of screen area for lookAt target)
export const TV_SCREEN_X = 755
export const TV_SCREEN_Y = 262

export default function Stage({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      width: STAGE_W,
      height: STAGE_H,
      position: 'relative',
      overflow: 'hidden',
      borderRadius: 6,
      boxShadow: '0 0 100px rgba(0,0,0,0.7)',
      flexShrink: 0,
    }}>
      {/* ── Wall ── */}
      <div style={{
        position: 'absolute', inset: 0, height: FLOOR_Y,
        background: 'linear-gradient(180deg, #D9C8AF 0%, #E8D8C0 60%, #D4C4AA 100%)',
      }} />

      {/* Subtle wallpaper texture lines */}
      <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: FLOOR_Y, opacity: 0.06 }}>
        {Array.from({ length: 30 }).map((_, i) => (
          <line key={i} x1={i * 34} y1={0} x2={i * 34} y2={FLOOR_Y} stroke="#5A3A1A" strokeWidth={1} />
        ))}
      </svg>

      {/* Wall spotlight */}
      <div style={{
        position: 'absolute', top: -60, left: '50%', transform: 'translateX(-50%)',
        width: 500, height: 500,
        background: 'radial-gradient(ellipse, rgba(255,240,200,0.18) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      {/* ── Baseboard ── */}
      <div style={{
        position: 'absolute', top: FLOOR_Y, left: 0, right: 0, height: 14,
        background: 'linear-gradient(180deg, #8B6B45, #6B4E2A)',
      }} />

      {/* ── Floor ── */}
      <div style={{
        position: 'absolute', top: FLOOR_Y + 14, left: 0, right: 0, bottom: 0,
        background: 'linear-gradient(180deg, #B89060 0%, #A07848 100%)',
      }}>
        {/* Wood grain */}
        <svg style={{ width: '100%', height: '100%', opacity: 0.12 }}>
          {Array.from({ length: 20 }).map((_, i) => (
            <line key={i} x1={0} y1={i * 10} x2={STAGE_W} y2={i * 10} stroke="#3A1A00" strokeWidth={0.8} />
          ))}
          {Array.from({ length: 12 }).map((_, i) => (
            <line key={i} x1={i * 85} y1={0} x2={i * 85} y2={200} stroke="#3A1A00" strokeWidth={0.5} />
          ))}
        </svg>
      </div>

      {/* ── TV prop (right side) ── */}
      <TVProp />

      {/* ── Left plant / curtain hint ── */}
      <PlantProp />

      {/* ── Characters / stage content ── */}
      {children}

      {/* Floor spotlight under characters */}
      <div style={{
        position: 'absolute', bottom: 0, left: '35%', right: '35%',
        height: 60,
        background: 'radial-gradient(ellipse, rgba(255,240,180,0.25) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />
    </div>
  )
}

// ─── TV Prop ───────────────────────────────────────────────────────────────────
function TVProp() {
  return (
    <svg
      style={{ position: 'absolute', top: 170, right: 60 }}
      width={160} height={220}
      viewBox="0 0 160 220"
    >
      {/* Stand */}
      <rect x={68} y={180} width={24} height={30} rx={2} fill="#4A3A2A" />
      <rect x={50} y={206} width={60} height={8} rx={3} fill="#3A2A1A" />

      {/* TV body */}
      <rect x={0} y={10} width={160} height={175} rx={10} fill="#2A2A2A" />
      <rect x={0} y={10} width={160} height={175} rx={10} fill="none" stroke="#1A1A1A" strokeWidth={3} />

      {/* Screen bezel */}
      <rect x={10} y={20} width={140} height={150} rx={6} fill="#1A1A1A" />

      {/* Screen glow */}
      <rect x={14} y={24} width={132} height={142} rx={4} fill="#0A1628" />

      {/* Screen content — colorful static/show */}
      <rect x={14} y={24} width={132} height={142} rx={4}
        fill="url(#tvGrad)" opacity={0.9} />
      <defs>
        <linearGradient id="tvGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF6B35" />
          <stop offset="35%" stopColor="#9B59B6" />
          <stop offset="65%" stopColor="#3498DB" />
          <stop offset="100%" stopColor="#2ECC71" />
        </linearGradient>
      </defs>

      {/* Screen shimmer lines */}
      {Array.from({ length: 8 }).map((_, i) => (
        <rect key={i} x={14} y={24 + i * 18} width={132} height={2} fill="white" opacity={0.04} />
      ))}

      {/* Screen glare */}
      <ellipse cx={50} cy={50} rx={30} ry={20} fill="white" opacity={0.06} transform="rotate(-20, 50, 50)" />

      {/* Power light */}
      <circle cx={148} cy={176} r={4} fill="#00FF88" opacity={0.9} />
    </svg>
  )
}

// ─── Plant Prop ────────────────────────────────────────────────────────────────
function PlantProp() {
  return (
    <svg style={{ position: 'absolute', bottom: 10, left: 28 }} width={70} height={130} viewBox="0 0 70 130">
      {/* Pot */}
      <path d="M 15 100 L 10 130 L 60 130 L 55 100 Z" fill="#B05A2A" />
      <rect x={8} y={96} width={54} height={8} rx={4} fill="#C87040" />
      {/* Trunk */}
      <rect x={30} y={50} width={10} height={52} rx={4} fill="#7A5530" />
      {/* Leaves */}
      <ellipse cx={35} cy={35} rx={30} ry={32} fill="#5A9A5A" />
      <ellipse cx={15} cy={55} rx={18} ry={14} fill="#4A8A4A" transform="rotate(-30, 15, 55)" />
      <ellipse cx={55} cy={55} rx={18} ry={14} fill="#4A8A4A" transform="rotate(30, 55, 55)" />
      <ellipse cx={35} cy={18} rx={18} ry={14} fill="#6AAA6A" />
    </svg>
  )
}
