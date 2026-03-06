# Muppet Stage

AI-animated puppet show. Type a situation, watch the character perform it with voice and lip sync.

## Stack

- **Next.js 15** (App Router, port 3326)
- **SVG puppet** — parametric mouth, eye tracking, emotions, blinking (`components/Puppet.tsx`)
- **ElevenLabs** — TTS voice (Callum voice, `eleven_turbo_v2`)
- **Rhubarb Lip Sync** — audio → Preston Blair phonemes → mouth animation
- **GPT-4.1** — AI director that converts natural language → action scripts
- **ffmpeg** — MP3 → WAV conversion for Rhubarb

## Project Structure

```
app/
  page.tsx              # Main UI — stage + director input panel
  api/direct/route.ts   # AI director: prompt → GPT-4.1 → Action[] script
  api/speak/route.ts    # TTS pipeline: text → ElevenLabs → ffmpeg → Rhubarb → audio + phonemes
  globals.css           # Styles (stage, puppet animations, director panel)
  layout.tsx            # Root layout
components/
  Puppet.tsx            # SVG muppet character (200x295, all parametric)
  Stage.tsx             # 960x540 stage with wall, floor, TV prop, plant prop
lib/
  use-director.ts       # Action sequencer hook — runs scripts with RAF tweening
prompts/
  director.md           # System prompt for GPT-4.1 (editable — stage layout, action schemas)
  artifact-scene.md     # Self-contained prompt for Claude Artifacts / ChatGPT
```

## How It Works

1. User types a situation (or clicks an example)
2. `/api/direct` sends it to GPT-4.1 with `prompts/director.md` as system prompt
3. GPT-4.1 returns an `Action[]` script (moveTo, lookAt, say, emotion, wait)
4. `useDirector` runs each action sequentially with smooth RAF-based animation
5. For `say` actions, `/api/speak` calls ElevenLabs TTS, converts to WAV, runs Rhubarb for phoneme timing
6. Audio plays in browser while mouth opens/closes per phoneme cue

## Action Types

| Action | Description |
|--------|-------------|
| `moveTo` | Walk to x position with easeInOut |
| `lookAt` | Turn eyes and head toward stage coordinates |
| `lookForward` | Reset gaze to audience |
| `say` | Speak with TTS + lip sync (text in subtitles) |
| `emotion` | Set face: neutral, happy, surprised, thinking, excited |
| `wait` | Pause in milliseconds |

## Environment Variables (.env.local)

```
ELEVENLABS_API_KEY=...
ELEVENLABS_VOICE_ID=N2lVS1w4EtoT3dr4eOWO
RHUBARB_PATH=/Users/avio/bin/rhubarb
OPENAI_API_KEY=...
```

## External Dependencies

- **Rhubarb Lip Sync** binary at `~/bin/rhubarb` with `~/bin/res/` directory
- **ffmpeg** (`/opt/homebrew/bin/ffmpeg`)

## Running

```bash
npm run dev    # http://localhost:3326
```

PM2: `pm2 start "npm run dev" --name muppet-stage`

## Editing Prompts

The AI director prompt is in `prompts/director.md`. Edit it to change:
- Stage layout / prop descriptions
- Available emotions
- Performance style and guidelines
- Dialogue tone
