import type { SceneAction } from './use-scene-director'

export const DEFAULT_SCRIPT: SceneAction[] = [
  { type: 'bgMusic', src: '/bg-music-jazz.mp3', volume: 0.12 },

  // ── WIDE: Opening — establish stage, plant the mouse drinking ──
  { type: 'setState', target: 'mouse', group: 'action', value: 'drinking' },
  { type: 'camera', mode: 'fullFrame', ms: 0 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'smug' },
  { type: 'wait', ms: 600 },
  { type: 'say', text: "[slow] So. You wanna hear about last night?" },
  { type: 'wait', ms: 300 },

  { type: 'setState', target: 'cat.head', group: 'expression', value: 'neutral' },
  { type: 'say', text: "Three AM. Dead quiet. I'm minding my own business." },
  // Cat strolls — stay wide, no cut needed
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'content' },
  { type: 'moveTo', x: 50, ms: 1200 },
  { type: 'setState', target: 'mouse', group: 'action', value: 'idle' },
  { type: 'wait', ms: 300 },

  // ── MEDIUM ON CAT: Discovery + confrontation — stay here for all dialogue ──
  { type: 'camera', mode: 'lookAt', target: 'cat', zoom: 'medium', ms: 0 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'right' },
  { type: 'wait', ms: 500 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'surprised' },
  { type: 'wait', ms: 400 },
  { type: 'say', text: "[whispers] And then I see it. A mouse. Just... sitting there." },
  { type: 'wait', ms: 300 },

  // Bravado — still medium, no cut
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'angry' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'setState', target: 'cat', group: 'pose', value: 'hands-on-hips' },
  { type: 'say', text: "So I give it the look. You know the look." },
  { type: 'wait', ms: 500 },

  { type: 'setState', target: 'cat.head', group: 'expression', value: 'smug' },
  { type: 'say', text: "[slow] The look that says... you picked the wrong apartment, buddy." },
  { type: 'wait', ms: 300 },

  // ── WIDE: Pounce + chase — physical comedy in full frame ──
  { type: 'camera', mode: 'fullFrame', ms: 500 },
  { type: 'setState', target: 'cat', group: 'pose', value: 'pointing-up' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'happy' },
  { type: 'moveTo', x: 120, ms: 800 },
  { type: 'say', text: "[excited] And I POUNCE!" },
  { type: 'wait', ms: 200 },

  // Mouse casually cycles away — stay wide, see everything
  { type: 'setState', target: 'mouse', group: 'action', value: 'driving' },
  { type: 'moveTo', target: 'mouse', x: -120, ms: 2500 },
  { type: 'setState', target: 'mouse', group: 'action', value: 'idle' },
  // Cat slides after it — still wide
  { type: 'setState', target: 'cat', group: 'pose', value: 'default' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'angry' },
  { type: 'moveTo', x: -60, ms: 800 },
  { type: 'wait', ms: 200 },
  { type: 'say', text: "It dodges left! I skid across the floor!" },
  { type: 'wait', ms: 400 },

  // ── CLOSE ON CAT: The save — playing it cool ──
  { type: 'camera', mode: 'lookAt', target: 'cat', zoom: 'close', ms: 0 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'bored' },
  { type: 'wait', ms: 600 },
  { type: 'say', text: "[sighs] OK, so it got away. This time." },
  { type: 'wait', ms: 400 },

  { type: 'setState', target: 'cat.head', group: 'expression', value: 'smug' },
  { type: 'setState', target: 'cat', group: 'pose', value: 'hands-on-hips' },
  { type: 'say', text: "But honestly? That was me at like... thirty percent." },
  { type: 'wait', ms: 300 },

  // ── CLOSE ON MOUSE: Punchline — hold through full drinking animation ──
  { type: 'setState', target: 'mouse', group: 'action', value: 'drinking' },
  { type: 'camera', mode: 'lookAt', target: 'mouse', zoom: 'close', ms: 0 },
  { type: 'wait', ms: 3000 },

  // ── WIDE FINALE: Tag line — both characters visible for maximum irony ──
  { type: 'camera', mode: 'fullFrame', ms: 800 },
  { type: 'setState', target: 'cat', group: 'pose', value: 'default' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'content' },
  { type: 'wait', ms: 400 },
  { type: 'say', text: "[slow] Next time? That mouse won't be so lucky." },
  { type: 'wait', ms: 1200 },

  { type: 'stopMusic', fadeMs: 2000 },
]
