'use client'

import { useMemo, useState } from 'react'
import Stage, { STAGE_W, CHAR_FLOOR, TV_SCREEN_X, TV_SCREEN_Y } from '@/components/Stage'
import Puppet from '@/components/Puppet'
import { useDirector, Action } from '@/lib/use-director'

// Eye height on the stage (used for lookAt direction calc)
const EYE_STAGE_Y = CHAR_FLOOR - 295 + 76  // ≈ 241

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

export default function Page() {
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
        body: JSON.stringify({ prompt: input }),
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
    <div className="stage-outer">
      <div className="stage-title">Muppet Stage — v0.1</div>

      <div style={{ position: 'relative' }}>
        <Stage>
          {/* Character */}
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

          {/* Subtitle */}
          <div className={`subtitle ${state.isTalking ? 'visible' : ''}`}>
            {state.spokenText}
          </div>
        </Stage>

        {/* Click-to-start overlay */}
        {!started && !loading && (
          <div
            onClick={() => setStarted(true)}
            style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(0,0,0,0.55)',
              cursor: 'pointer',
              borderRadius: 6,
            }}
          >
            <div style={{
              color: '#fff', fontSize: 22, fontWeight: 600,
              background: 'rgba(255,255,255,0.12)',
              border: '2px solid rgba(255,255,255,0.3)',
              padding: '14px 36px', borderRadius: 40,
              letterSpacing: '0.06em',
            }}>
              &#9654; Click to start
            </div>
          </div>
        )}

        {/* Loading overlay */}
        {loading && (
          <div
            style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(0,0,0,0.55)',
              borderRadius: 6,
            }}
          >
            <div style={{
              color: '#fff', fontSize: 18, fontWeight: 500,
              letterSpacing: '0.04em',
            }}>
              Writing the script...
            </div>
          </div>
        )}
      </div>

      {/* Director input */}
      <div className="director-panel">
        <form
          onSubmit={(e) => { e.preventDefault(); handleDirect() }}
          style={{ display: 'flex', gap: 10, width: '100%' }}
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe a situation... e.g. 'The character is terrified of the plant'"
            disabled={loading}
            className="director-input"
          />
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="director-btn"
          >
            {loading ? 'Writing...' : 'Direct!'}
          </button>
        </form>

        <div className="director-examples">
          {EXAMPLES.map((ex, i) => (
            <button
              key={i}
              className="example-btn"
              disabled={loading}
              onClick={() => { setPrompt(ex); handleDirect(ex) }}
            >
              {ex}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
