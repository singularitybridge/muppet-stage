'use client'

import { useEffect, useMemo, useState } from 'react'
import SceneRenderer from '@/components/SceneRenderer'
import { useSceneDirector, type SceneAction } from '@/lib/use-scene-director'
import type { SceneConfig } from '@/lib/scene-types'
import { ArrowLeft, Clapperboard, Loader2, Play, RotateCcw, Sparkles, Layers } from 'lucide-react'

const SCENE_SLUG = 'cat-stage'

const DEFAULT_SCRIPT: SceneAction[] = [
  // Start background music
  { type: 'bgMusic', src: '/bg-music-jazz.mp3', volume: 0.12 },

  // ── ACT 1: The Setup ──
  { type: 'wait', ms: 500 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'right' },
  { type: 'wait', ms: 400 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'smug' },
  { type: 'wait', ms: 300 },
  { type: 'say', text: "[slow] So. You wanna hear about last night?" },
  { type: 'wait', ms: 300 },

  { type: 'setState', target: 'cat.head', group: 'expression', value: 'neutral' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'down' },
  { type: 'wait', ms: 400 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'say', text: "Three AM. Dead quiet. I'm minding my own business." },
  { type: 'wait', ms: 200 },

  // Casual stroll right
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'content' },
  { type: 'moveTo', x: 60, ms: 1000 },
  { type: 'wait', ms: 300 },

  // ── ACT 2: The Discovery ──
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'right' },
  { type: 'wait', ms: 500 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'surprised' },
  { type: 'wait', ms: 300 },
  { type: 'say', text: "[surprised] And then I hear it. A tiny sound. Like little feet on the floor." },
  { type: 'wait', ms: 200 },

  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'down' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'neutral' },
  { type: 'wait', ms: 400 },
  { type: 'say', text: "[whispers] I freeze. My ears go up. My eyes lock on." },
  { type: 'wait', ms: 300 },

  // Creep left toward the "mouse"
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'angry' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'moveTo', x: -80, ms: 1500 },
  { type: 'wait', ms: 200 },

  // ── ACT 3: The Confrontation ──
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'surprised' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'down' },
  { type: 'wait', ms: 400 },
  { type: 'say', text: "[excited] There it is! A mouse! Right there! Just staring at me!" },
  { type: 'wait', ms: 200 },

  { type: 'setState', target: 'cat.head', group: 'expression', value: 'angry' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'setState', target: 'cat', group: 'pose', value: 'hands-on-hips' },
  { type: 'say', text: "So I give it the look. You know the look." },
  { type: 'wait', ms: 400 },

  { type: 'setState', target: 'cat.head', group: 'expression', value: 'smug' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'right' },
  { type: 'wait', ms: 300 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'say', text: "[slow] The look that says... you picked the wrong apartment, buddy." },
  { type: 'wait', ms: 300 },
  { type: 'setState', target: 'cat', group: 'pose', value: 'default' },

  // ── ACT 4: The Chase ──
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'happy' },
  { type: 'moveTo', x: 120, ms: 800 },
  { type: 'wait', ms: 200 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'right' },
  { type: 'setState', target: 'cat', group: 'pose', value: 'pointing-up' },
  { type: 'say', text: "[excited] And I POUNCE!" },
  { type: 'wait', ms: 200 },

  { type: 'setState', target: 'cat', group: 'pose', value: 'default' },
  { type: 'moveTo', x: -100, ms: 700 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'wait', ms: 200 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'surprised' },
  { type: 'say', text: "It dodges left! I skid across the floor!" },
  { type: 'wait', ms: 200 },

  { type: 'moveTo', x: 80, ms: 600 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'angry' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'down' },
  { type: 'wait', ms: 300 },

  // Dramatic pause — lights off
  { type: 'setState', target: 'background', group: 'scene', value: 'lights-off' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'surprised' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'up' },
  { type: 'wait', ms: 600 },
  { type: 'say', text: "[surprised] Then — the lights go out! Total darkness!" },
  { type: 'wait', ms: 500 },

  // ── ACT 5: The Twist ──
  { type: 'setState', target: 'background', group: 'scene', value: 'default' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'bored' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'wait', ms: 400 },
  { type: 'moveTo', x: 0, ms: 1000 },
  { type: 'wait', ms: 300 },

  { type: 'say', text: "[sighs] And when the lights come back on? The mouse is gone." },
  { type: 'wait', ms: 400 },

  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'down' },
  { type: 'wait', ms: 500 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'content' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'wait', ms: 300 },
  { type: 'say', text: "Just vanished. Like it was never there." },
  { type: 'wait', ms: 500 },

  // ── ACT 6: The Punchline ──
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'smug' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'right' },
  { type: 'wait', ms: 300 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'say', text: "But here's the thing." },
  { type: 'wait', ms: 400 },

  { type: 'setState', target: 'cat.head', group: 'expression', value: 'happy' },
  { type: 'say', text: "[laughs] Turns out it wasn't a mouse. It was a dust bunny." },
  { type: 'wait', ms: 300 },

  { type: 'setState', target: 'cat.head', group: 'expression', value: 'smug' },
  { type: 'setState', target: 'cat', group: 'pose', value: 'hands-on-hips' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'up' },
  { type: 'wait', ms: 400 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'say', text: "[slow] But I still caught it. Because I'm a professional." },
  { type: 'wait', ms: 500 },

  { type: 'setState', target: 'cat', group: 'pose', value: 'default' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'content' },
  { type: 'wait', ms: 800 },

  // Fade out music
  { type: 'stopMusic', fadeMs: 2000 },
]

const EXAMPLES = [
  'The cat notices something weird outside the window and investigates',
  'The cat is bored out of its mind and starts complaining about everything',
  'The cat tells a dramatic story about catching a mouse last night',
  'The cat discovers the lamp can turn off and freaks out in the dark',
]

export default function ScenePage() {
  const [config, setConfig] = useState<SceneConfig | null>(null)
  const [started, setStarted] = useState(false)
  const [script, setScript] = useState<SceneAction[]>(DEFAULT_SCRIPT)
  const [replayKey, setReplayKey] = useState(0)
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const stableScript = useMemo(() => script, [script])
  // replayKey in deps forces director to restart
  const directorScript = useMemo(() => [...stableScript], [stableScript, replayKey])
  const state = useSceneDirector(directorScript, started && !loading)

  function handleReplay() {
    setReplayKey(k => k + 1)
    if (!started) setStarted(true)
  }

  // Load scene config
  useEffect(() => {
    fetch(`/api/scenes/${SCENE_SLUG}`)
      .then(r => r.json())
      .then(data => { if (data.config) setConfig(data.config) })
  }, [])

  async function handleDirect(text?: string) {
    const input = text || prompt
    if (!input.trim() || loading) return

    setLoading(true)
    try {
      const res = await fetch('/api/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: input, mode: 'scene' }),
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
          Cat Stage
          <span className="text-[10px] font-normal text-white/20 bg-white/5 px-1.5 py-0.5 rounded">Scene</span>
        </h1>
        <div className="w-px h-4 bg-white/10" />
        <a
          href="/scenes"
          className="text-xs text-white/30 hover:text-white/60 transition-colors flex items-center gap-1"
        >
          <Layers className="w-3 h-3" />
          Scene Editor
        </a>
      </div>

      {/* Stage */}
      <div className="relative">
        {config ? (
          <div className="rounded-md overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.7)]"
            style={{ width: config.canvas.width, height: config.canvas.height }}
          >
            <SceneRenderer
              config={config}
              state={state}
              assetBase={`/api/scenes/${SCENE_SLUG}/assets`}
            />

            {/* Subtitle */}
            <div className={`subtitle ${state.isTalking ? 'visible' : ''}`}>
              {state.spokenText}
            </div>
          </div>
        ) : (
          <div
            className="flex items-center justify-center text-white/30 rounded-md bg-neutral-900"
            style={{ width: 960, height: 540 }}
          >
            Loading scene...
          </div>
        )}

        {/* Click-to-start overlay */}
        {!started && !loading && config && (
          <div
            onClick={() => setStarted(true)}
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/55 cursor-pointer rounded-md"
          >
            <div className="flex items-center gap-2.5 text-white text-lg font-semibold bg-white/10 border border-white/20 px-8 py-3.5 rounded-full backdrop-blur-sm hover:bg-white/15 transition-colors">
              <Play className="w-5 h-5 fill-white" />
              Click to start
            </div>
          </div>
        )}

        {/* Loading overlay */}
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/55 rounded-md">
            <div className="flex items-center gap-2.5 text-white/80 text-base font-medium tracking-wide">
              <Loader2 className="w-5 h-5 animate-spin" />
              Writing the script...
            </div>
          </div>
        )}

        {/* Replay button */}
        {started && !loading && (
          <button
            onClick={handleReplay}
            className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 bg-black/50 hover:bg-black/70
                       text-white/60 hover:text-white text-xs font-medium px-3 py-1.5 rounded-full
                       backdrop-blur-sm cursor-pointer transition-all border border-white/10 hover:border-white/20"
          >
            <RotateCcw className="w-3 h-3" />
            Replay
          </button>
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
              placeholder="Describe a situation... e.g. 'The cat is suspicious about the lamp'"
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
