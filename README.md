# Muppet Stage

An AI-powered puppet show engine. Describe a situation and watch an animated muppet character perform it — complete with movement, emotions, voice acting, and lip sync.

![Next.js](https://img.shields.io/badge/Next.js-15-black) ![ElevenLabs](https://img.shields.io/badge/ElevenLabs-TTS-blue) ![GPT-4.1](https://img.shields.io/badge/OpenAI-GPT--4.1-green)

## How It Works

1. You describe a scene — *"The character is terrified of the plant"*
2. GPT-4.1 writes a performance script (movement, emotions, dialogue)
3. The puppet performs it on a theatrical stage with real voice and lip sync

The character is a hand-drawn SVG muppet with parametric mouth, eye tracking, emotion-driven eyebrows, and random blinking. Voice comes from ElevenLabs TTS, lip sync from Rhubarb Lip Sync.

## Quick Start

```bash
git clone <repo-url>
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
- **Rhubarb Lip Sync** — [download from GitHub releases](https://github.com/DanielSWolf/rhubarb-lip-sync/releases) (extract binary + `res/` directory together)

## Features

- **AI Director** — describe any situation and get a unique performance
- **Real voice** — ElevenLabs text-to-speech with a husky, playful character voice
- **Lip sync** — Rhubarb analyzes audio and generates phoneme-accurate mouth animation
- **Expressive character** — 5 emotions, eye tracking, head tilting, random blinking
- **Theatrical stage** — warm backdrop, wooden floor, interactive props (TV, plant)
- **Example prompts** — click pre-written scenarios to see instant performances

## Architecture

```
User prompt
    |
    v
/api/direct --> GPT-4.1 --> Action[] script
    |
    v
useDirector --> runs actions sequentially
    |
    |-- moveTo, lookAt, emotion, wait --> SVG animation (RAF)
    |
    |-- say --> /api/speak --> ElevenLabs TTS
                    |              |
                    v              v
                  ffmpeg      MP3 audio
                    |              |
                    v              v
                 Rhubarb      Browser playback
                    |
                    v
              Phoneme timing --> mouth animation
```

## Customization

### Prompts

Edit `prompts/director.md` to change how the AI writes performances — stage layout, available props, dialogue style, emotional range.

### Character

Edit `components/Puppet.tsx` — the character is pure SVG with parametric controls for mouth, eyes, eyebrows, and head tilt.

### Stage

Edit `components/Stage.tsx` — add or modify props, change the backdrop, adjust dimensions.

## License

MIT
