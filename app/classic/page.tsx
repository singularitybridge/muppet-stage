'use client'

import { useMemo, useState } from 'react'
import Stage, { STAGE_W, CHAR_FLOOR, TV_SCREEN_X, TV_SCREEN_Y } from '@/components/Stage'
import Puppet from '@/components/Puppet'
import { useDirector, Action } from '@/lib/use-director'
import { ArrowLeft, Clapperboard, Loader2, Play, Sparkles } from 'lucide-react'

const EYE_STAGE_Y = CHAR_FLOOR - 295 + 76

const DEFAULT_SCRIPT: Action[] = [
  { type: 'wait',        ms: 600 },
  { type: 'moveTo',      x: 360, ms: 1500 },
  { type: 'wait',        ms: 500 },
  { type: 'emotion',     value: 'surprised' },
  { type: 'lookAt',      stageX: TV_SCREEN_X, stageY: TV_SCREEN_Y, eyeStageY: EYE_STAGE_Y, ms: 550 },
  { type: 'wait',        ms: 1600 },
  { type: 'lookForward', ms: 480 },
  { type: 'emotion',     value: 'excited' },
  { type: 'wait',        ms: 250 },
  { type: 'say',         text: "Have you seen what's on that screen? I've never seen anything so bizarre in all my days!" },
  { type: 'wait',        ms: 400 },
  { type: 'emotion',     value: 'thinking' },
  { type: 'lookAt',      stageX: TV_SCREEN_X, stageY: TV_SCREEN_Y, eyeStageY: EYE_STAGE_Y, ms: 400 },
  { type: 'wait',        ms: 800 },
  { type: 'lookForward', ms: 350 },
  { type: 'emotion',     value: 'neutral' },
  { type: 'wait',        ms: 300 },
  { type: 'moveTo',      x: 60, ms: 1300 },
  { type: 'wait',        ms: 1200 },
]

const EXAMPLES = [
  'The character discovers the plant is actually alive and tries to have a conversation with it',
  'A breaking news alert appears on the TV — the character reacts dramatically',
  'The character is a theater critic reviewing this very stage',
  'The character just won the lottery and can\'t contain their excitement',
]

export default function ClassicPage() {
  const [started, setStarted] = useState(false)
  const [script, setScript] = useState<Action[]>(DEFAULT_SCRIPT)
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const stableScript = useMemo(() => script, [script])
  const state = useDirector(stableScript, STAGE_W, started && !loading)

  const charTop = CHAR_FLOOR - 295

  async function handleDirect(text?: string) {
    const input = text || prompt
    if (!input.trim() || loading) return

    setLoading(true)
    try {
      const res = await fetch('/api/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: input, mode: 'classic' }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setScript(data.script)
      if (!started) setStarted(true)
    } catch (e) {
      console.error('[direct] error:', e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-5 py-8 px-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <a href="/" className="text-white/30 hover:text-white/60 transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </a>
        <h1 className="text-sm uppercase tracking-[0.12em] text-white/30 flex items-center gap-2">
          <Clapperboard className="w-4 h-4" />
          Classic Stage
          <span className="text-[10px] font-normal text-white/20 bg-white/5 px-1.5 py-0.5 rounded">SVG</span>
        </h1>
      </div>

      {/* Stage */}
      <div className="relative">
        <Stage>
          <div
            style={{
              position: 'absolute',
              left: state.x,
              top: charTop,
              width: 200,
              willChange: 'left',
            }}
          >
            <Puppet
              mouthOpen={state.mouthOpen}
              lookDir={state.lookDir}
              headTilt={state.headTilt}
              emotion={state.emotion}
              isWalking={state.isWalking}
              isTalking={state.isTalking}
            />
          </div>

          <div className={`subtitle ${state.isTalking ? 'visible' : ''}`}>
            {state.spokenText}
          </div>
        </Stage>

        {!started && !loading && (
          <div
            onClick={() => setStarted(true)}
            className="absolute inset-0 flex items-center justify-center bg-black/55 cursor-pointer rounded-md"
          >
            <div className="flex items-center gap-2.5 text-white text-lg font-semibold bg-white/10 border border-white/20 px-8 py-3.5 rounded-full backdrop-blur-sm hover:bg-white/15 transition-colors">
              <Play className="w-5 h-5 fill-white" />
              Click to start
            </div>
          </div>
        )}

        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/55 rounded-md">
            <div className="flex items-center gap-2.5 text-white/80 text-base font-medium tracking-wide">
              <Loader2 className="w-5 h-5 animate-spin" />
              Writing the script...
            </div>
          </div>
        )}
      </div>

      {/* Director panel */}
      <div className="w-[960px] flex flex-col gap-3">
        <form
          onSubmit={(e) => { e.preventDefault(); handleDirect() }}
          className="flex gap-2.5"
        >
          <div className="relative flex-1">
            <Sparkles className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') { setPrompt(''); e.currentTarget.blur() } }}
              placeholder="Describe a situation... e.g. 'The character is terrified of the plant'"
              disabled={loading}
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg py-3 pl-10 pr-4 text-sm text-white
                         placeholder:text-white/25 outline-none transition-all
                         focus:border-white/20 focus:bg-white/[0.06] focus:ring-1 focus:ring-white/10
                         disabled:opacity-40"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="bg-white/10 border border-white/[0.12] rounded-lg px-6 py-3 text-sm font-semibold text-white
                       whitespace-nowrap cursor-pointer transition-all flex items-center gap-2
                       hover:bg-white/[0.16] hover:border-white/20
                       disabled:opacity-30 disabled:cursor-default disabled:hover:bg-white/10"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Writing...
              </>
            ) : (
              <>
                <Clapperboard className="w-4 h-4" />
                Direct!
              </>
            )}
          </button>
        </form>

        <div className="flex gap-2 flex-wrap">
          {EXAMPLES.map((ex, i) => (
            <button
              key={i}
              disabled={loading}
              onClick={() => { setPrompt(ex); handleDirect(ex) }}
              className="bg-white/[0.03] border border-white/[0.06] rounded-full px-3.5 py-1.5 text-[11px] text-white/35
                         cursor-pointer transition-all
                         hover:bg-white/[0.07] hover:text-white/60 hover:border-white/[0.12]
                         disabled:opacity-25 disabled:cursor-default"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
