import type { SceneAction } from './use-scene-director'

export const DEFAULT_SCRIPT: SceneAction[] = [
  // Start background music + establish wide shot
  { type: 'bgMusic', src: '/bg-music-jazz.mp3', volume: 0.12 },

  // ── ACT 1: The Setup — Mouse is drinking in the corner ──
  { type: 'setState', target: 'mouse', group: 'action', value: 'drinking' },
  { type: 'camera', mode: 'lookAt', target: 'cat', zoom: 'wide', ms: 300 },
  { type: 'wait', ms: 500 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'right' },
  { type: 'wait', ms: 400 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'smug' },
  { type: 'wait', ms: 300 },
  // Close-up on cat for opening line
  { type: 'camera', mode: 'lookAt', target: 'cat', zoom: 'medium', ms: 800 },
  { type: 'say', text: "[slow] So. You wanna hear about last night?" },
  { type: 'wait', ms: 300 },

  { type: 'setState', target: 'cat.head', group: 'expression', value: 'neutral' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'down' },
  { type: 'wait', ms: 400 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'say', text: "Three AM. Dead quiet. I'm minding my own business." },
  { type: 'wait', ms: 200 },

  // Pull back to wide for the stroll
  { type: 'camera', mode: 'fullFrame', ms: 1000 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'content' },
  { type: 'moveTo', x: 60, ms: 1000 },
  { type: 'wait', ms: 300 },

  // ── ACT 2: The Discovery — Cat notices the mouse ──
  { type: 'setState', target: 'mouse', group: 'action', value: 'idle' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'right' },
  { type: 'wait', ms: 500 },
  // Quick cut to mouse
  { type: 'camera', mode: 'lookAt', target: 'mouse', zoom: 'close', ms: 400 },
  { type: 'wait', ms: 800 },
  // Back to cat — surprised
  { type: 'camera', mode: 'lookAt', target: 'cat', zoom: 'medium', ms: 500 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'surprised' },
  { type: 'wait', ms: 300 },
  { type: 'say', text: "[surprised] And then I hear it. A tiny sound. Like little feet on the floor." },
  { type: 'wait', ms: 200 },

  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'down' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'neutral' },
  { type: 'wait', ms: 400 },
  { type: 'say', text: "[whispers] I freeze. My ears go up. My eyes lock on." },
  { type: 'wait', ms: 300 },

  // Wide shot for the creep
  { type: 'camera', mode: 'fullFrame', ms: 600 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'angry' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'moveTo', x: -80, ms: 1500 },
  { type: 'wait', ms: 200 },

  // ── ACT 3: The Confrontation ──
  { type: 'camera', mode: 'lookAt', target: 'cat', zoom: 'close', ms: 500 },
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

  // ── ACT 4: The Chase — Mouse drives away! ──
  { type: 'camera', mode: 'fullFrame', ms: 500 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'happy' },
  { type: 'moveTo', x: 120, ms: 800 },
  { type: 'wait', ms: 200 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'right' },
  { type: 'setState', target: 'cat', group: 'pose', value: 'pointing-up' },
  { type: 'say', text: "[excited] And I POUNCE!" },
  { type: 'wait', ms: 200 },

  // Mouse starts driving left!
  { type: 'setState', target: 'mouse', group: 'action', value: 'driving' },
  { type: 'moveTo', target: 'mouse', x: -300, ms: 3000 },

  // Follow the mouse as it escapes
  { type: 'camera', mode: 'lookAt', target: 'mouse', zoom: 'medium', follow: true, ms: 600 },

  { type: 'setState', target: 'cat', group: 'pose', value: 'default' },
  { type: 'moveTo', x: -100, ms: 700 },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  { type: 'wait', ms: 200 },

  // Back to cat reaction
  { type: 'camera', mode: 'lookAt', target: 'cat', zoom: 'medium', ms: 500 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'surprised' },
  { type: 'say', text: "It dodges left! I skid across the floor!" },
  { type: 'wait', ms: 200 },

  { type: 'moveTo', x: 80, ms: 600 },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'angry' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'down' },
  { type: 'wait', ms: 300 },

  // Dramatic pause — lights off, mouse stops
  { type: 'camera', mode: 'fullFrame', ms: 300 },
  { type: 'setState', target: 'background', group: 'scene', value: 'lights-off' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'surprised' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'up' },
  { type: 'setState', target: 'mouse', group: 'action', value: 'idle' },
  { type: 'wait', ms: 600 },
  { type: 'say', text: "[surprised] Then — the lights go out! Total darkness!" },
  { type: 'wait', ms: 500 },

  // ── ACT 5: The Twist ──
  { type: 'setState', target: 'background', group: 'scene', value: 'default' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'bored' },
  { type: 'setState', target: 'cat.head', group: 'gaze', value: 'center' },
  // Mouse sneaks back to original position
  { type: 'moveTo', target: 'mouse', x: 0, ms: 100 },
  { type: 'wait', ms: 400 },
  { type: 'camera', mode: 'lookAt', target: 'cat', zoom: 'medium', ms: 800 },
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

  // ── ACT 6: The Punchline — Mouse sneaks back with a drink ──
  // Quick peek at mouse drinking behind the cat
  { type: 'setState', target: 'mouse', group: 'action', value: 'drinking' },
  { type: 'camera', mode: 'lookAt', target: 'mouse', zoom: 'close', ms: 400 },
  { type: 'wait', ms: 1200 },

  // Back to cat for the punchline
  { type: 'camera', mode: 'lookAt', target: 'cat', zoom: 'medium', ms: 500 },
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

  // Wide shot for finale
  { type: 'camera', mode: 'fullFrame', ms: 1000 },
  { type: 'setState', target: 'cat', group: 'pose', value: 'default' },
  { type: 'setState', target: 'cat.head', group: 'expression', value: 'content' },
  { type: 'setState', target: 'mouse', group: 'action', value: 'idle' },
  { type: 'wait', ms: 800 },

  // Fade out music
  { type: 'stopMusic', fadeMs: 2000 },
]
