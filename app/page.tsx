'use client'

import { Clapperboard, Layers, FlaskConical, Sparkles, Image } from 'lucide-react'

const STAGES = [
  {
    title: 'Classic Stage',
    description: 'SVG generative puppet with smooth animations — eye tracking, head tilt, lip sync, and walking.',
    href: '/classic',
    tag: 'SVG',
    preview: (
      <svg viewBox="0 0 200 140" className="w-full h-full">
        {/* Mini stage preview */}
        <rect x={0} y={0} width={200} height={85} rx={4} fill="#D9C8AF" />
        <rect x={0} y={85} width={200} height={6} fill="#8B6B45" />
        <rect x={0} y={91} width={200} height={49} rx={0} fill="#B89060" />
        {/* Mini puppet */}
        <ellipse cx={90} cy={72} rx={12} ry={13} fill="#5AA060" />
        <ellipse cx={90} cy={50} rx={18} ry={17} fill="#72BF78" />
        <circle cx={83} cy={47} r={5} fill="#F5F5F0" stroke="#2A2A2A" strokeWidth={0.5} />
        <circle cx={97} cy={47} r={5} fill="#F5F5F0" stroke="#2A2A2A" strokeWidth={0.5} />
        <circle cx={84} cy={47} r={2.5} fill="#3A7FCC" />
        <circle cx={98} cy={47} r={2.5} fill="#3A7FCC" />
        <path d="M 80 56 Q 90 53 100 56" fill="none" stroke="#2A2A2A" strokeWidth={1.2} />
        {/* Mini TV */}
        <rect x={155} y={40} width={30} height={35} rx={3} fill="#2A2A2A" />
        <rect x={158} y={43} width={24} height={27} rx={2} fill="#0A1628" />
        <circle cx={175} cy={65} r={1.5} fill="#00FF88" />
      </svg>
    ),
  },
  {
    title: 'Cat Stage',
    description: 'Hand-drawn cat character with swappable head expressions, mouth shapes for lip sync, and watercolor backgrounds.',
    href: '/scene',
    tag: 'Scene',
    preview: (
      <div className="w-full h-full flex items-center justify-center overflow-hidden rounded">
        <img
          src="/api/scenes/cat-stage/assets/background/assets/cat-scene-bg.png"
          alt="Cat stage preview"
          className="w-full h-full object-cover"
        />
      </div>
    ),
  },
]

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      {/* Title */}
      <div className="flex items-center gap-2.5 mb-2">
        <Clapperboard className="w-5 h-5 text-white/25" />
        <h1 className="text-lg uppercase tracking-[0.15em] text-white/40 font-semibold">
          Muppet Stage
        </h1>
      </div>
      <p className="text-sm text-white/20 mb-10">Pick a stage to perform on</p>

      {/* Stage cards */}
      <div className="flex gap-5">
        {STAGES.map(stage => (
          <a
            key={stage.href}
            href={stage.href}
            className="group w-72 bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden
                       transition-all hover:bg-white/[0.06] hover:border-white/[0.12] hover:shadow-2xl"
          >
            {/* Preview */}
            <div className="relative h-40 bg-white/[0.02] overflow-hidden">
              {stage.preview}
              <div className="absolute top-2 right-2 text-[9px] font-semibold uppercase tracking-wider
                              bg-white/10 text-white/40 px-2 py-0.5 rounded-full backdrop-blur-sm">
                {stage.tag}
              </div>
            </div>

            {/* Info */}
            <div className="p-4 space-y-2">
              <h2 className="text-sm font-semibold text-white/70 group-hover:text-white/90 transition-colors">
                {stage.title}
              </h2>
              <p className="text-[11px] text-white/30 leading-relaxed">
                {stage.description}
              </p>
            </div>
          </a>
        ))}
      </div>

      {/* Tools links */}
      <div className="flex items-center gap-4 mt-10">
        <a
          href="/scenes"
          className="text-xs text-white/25 hover:text-white/50 transition-colors flex items-center gap-1.5"
        >
          <Layers className="w-3.5 h-3.5" />
          Scene Editor
        </a>
        <div className="w-px h-3 bg-white/10" />
        <a
          href="/characters"
          className="text-xs text-white/25 hover:text-white/50 transition-colors flex items-center gap-1.5"
        >
          <FlaskConical className="w-3.5 h-3.5" />
          Character Lab
        </a>
      </div>
    </div>
  )
}
