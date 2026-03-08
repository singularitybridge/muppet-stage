# Muppet Stage

An AI-directed 2D puppet animation engine. Describe a situation and watch an animated character perform it — complete with movement, expressions, voice acting, and lip sync.

![Next.js](https://img.shields.io/badge/Next.js-15-black) ![ElevenLabs](https://img.shields.io/badge/ElevenLabs-TTS-blue) ![GPT-4.1](https://img.shields.io/badge/OpenAI-GPT--4.1-green)

## How It Works

1. You describe a scene — *"The cat is suspicious about the lamp"*
2. GPT-4.1 writes a performance script (movement, expressions, gaze, dialogue)
3. The puppet performs it on stage with real voice and lip sync

## Quick Start

```bash
git clone https://github.com/singularitybridge/muppet-stage.git
cd muppet-stage
npm install
```

Create `.env.local`:

```
ELEVENLABS_API_KEY=your-key
ELEVENLABS_VOICE_ID=N2lVS1w4EtoT3dr4eOWO
OPENAI_API_KEY=your-key
RHUBARB_PATH=/path/to/rhubarb
```

```bash
npm run dev
# Open http://localhost:3326
```

### Prerequisites

- **Node.js 18+**
- **ffmpeg** — `brew install ffmpeg`
- **Rhubarb Lip Sync** — [download from GitHub releases](https://github.com/DanielSWolf/rhubarb-lip-sync/releases)

## Features

- **AI Director** — describe any situation and get a unique performance
- **Actor-based engine** — game-engine-like architecture where each character is a self-contained folder with manifest, assets, and behavior code
- **Real voice** — ElevenLabs text-to-speech
- **Lip sync** — Rhubarb analyzes audio and generates phoneme-accurate mouth animation
- **Expressive characters** — expressions, gaze directions, eyebrows, head bobbing, walking animation
- **Visual scene editor** — layer tree, transform controls, asset management
- **Dynamic AI prompts** — director prompt auto-generated from actor capabilities

## Architecture

```
scenes/cat-stage/
├── scene.json                    # Stage manifest (canvas, assembly order)
├── background/                   # Background part
│   ├── part.json
│   └── assets/
└── actors/
    └── cat/                      # Actor folder
        ├── actor.json            # Manifest (children, states, actions)
        ├── cat.ts                # Body behavior (walk cycle, idle sway)
        ├── body/                 # Part
        ├── legs/                 # Part
        ├── tail/                 # Part
        └── head/                 # Sub-actor
            ├── actor.json        # States: expression, gaze, mouth
            ├── head.ts           # Head behavior (bobbing, talk animation)
            ├── face/             # Face part (swappable assets per state)
            ├── eyes-bg/          # Eye whites
            ├── pupils/           # Pupils
            ├── brow-left/        # Left eyebrow
            └── brow-right/       # Right eyebrow
```

### Pipeline

```
User prompt
    → /api/direct → GPT-4.1 → Action[] script
        → useSceneDirector runs actions sequentially
            ├── moveTo, setState, wait → per-frame animation (RAF)
            └── say → /api/speak → ElevenLabs TTS
                          ├── ffmpeg → WAV
                          └── Rhubarb → phoneme timing → mouth animation
```

### Action Types

```jsonc
{ "type": "setState", "target": "cat.head", "group": "expression", "value": "happy" }
{ "type": "setState", "target": "cat.head", "group": "gaze", "value": "up" }
{ "type": "setState", "target": "background", "group": "scene", "value": "lights-off" }
{ "type": "moveTo", "x": 100, "ms": 1200 }
{ "type": "say", "text": "Oh my, what a wonderful day!" }
{ "type": "wait", "ms": 600 }
```

### Key Modules

| Module | Purpose |
|---|---|
| `lib/scene-assembler.ts` | Reads actor folder tree → `SceneConfig` |
| `lib/scene-disassembler.ts` | Writes `SceneConfig` → actor folder tree |
| `lib/prompt-generator.ts` | Auto-generates AI director prompt from actor manifests |
| `lib/use-scene-director.ts` | Runs action scripts sequentially with timing |
| `lib/use-actor-rig.ts` | Per-frame animation loop, merges all actor behaviors |
| `lib/animation-utils.ts` | Organic motion, exponential smoothing utilities |
| `components/SceneRenderer.tsx` | Generic scene renderer from `SceneConfig` + puppet state |

## Pages

| Route | Description |
|---|---|
| `/` | Home menu |
| `/scene` | Live performance stage with AI director input |
| `/scenes` | Visual scene editor (layers, transforms, assets) |

## License

MIT
