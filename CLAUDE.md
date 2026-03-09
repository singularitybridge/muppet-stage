# Muppet Stage

AI-animated puppet show. Type a situation, watch the character perform it with voice and lip sync.

## Stack

- **Next.js 15** (App Router, port 3326)
- **Two puppet systems**: Classic SVG puppet + Image-based scene puppet
- **ElevenLabs** — TTS voice (Callum voice, `eleven_turbo_v2`)
- **Rhubarb Lip Sync** — audio → Preston Blair phonemes → mouth animation
- **GPT-4.1** — AI director that converts natural language → action scripts
- **ffmpeg** — MP3 → WAV conversion for Rhubarb

## Project Structure

```
app/
  page.tsx              # Landing page
  classic/page.tsx      # Classic SVG puppet stage
  scene/page.tsx        # Image-based scene puppet stage
  scenes/page.tsx       # Scene editor (asset management, crop, pivot points)
  api/direct/route.ts   # AI director: prompt → GPT-4.1 → Action[] script
  api/speak/route.ts    # TTS pipeline: text → ElevenLabs → ffmpeg → Rhubarb → audio + phonemes
  api/scenes/           # Scene API routes (list, assets, crop, save)
  api/video-bg-remove/  # Video BG removal (ffmpeg colorkey → WebM alpha)
  globals.css           # Styles (stage, puppet animations, scene animations)
  layout.tsx            # Root layout
components/
  Puppet.tsx            # SVG muppet character (200x295, parametric)
  Stage.tsx             # 960x540 classic stage with wall, floor, TV, plant
  SceneRenderer.tsx     # Image-based scene renderer (layered PNG compositing)
lib/
  use-director.ts       # Classic puppet action sequencer (RAF tweening)
  use-scene-director.ts # Scene puppet action sequencer (moveTo, say, camera, setState, etc.)
  use-scene-rig.ts      # Procedural rig animation (sine waves, spring physics, state blending)
  use-actor-rig.ts      # Actor behavior registry (cat, mouse → per-actor tick logic)
  scene-types.ts        # Shared types: SceneConfig, ScenePuppetState, CameraState
  scene-utils.ts        # Scene tree walking (flattenTree, getStatesForPath, etc.)
  default-script.ts     # Default demo script (shared between scene player + editor)
  prompt-generator.ts   # Auto-generates AI director prompt from scene manifests
scenes/
  cat-stage/
    scene.json          # Scene manifest (canvas, assembly of actors + parts)
    actors/cat/         # Cat actor (actor.json, head/body parts, behavior)
    actors/mouse/       # Mouse actor (actor.json, body part, video animations)
prompts/
  director.md           # System prompt for GPT-4.1 (editable)
  artifact-scene.md     # Self-contained prompt for Claude Artifacts / ChatGPT
public/
  scenes/               # Scene asset directories
    cat-stage/          # Cat puppet scene
      scene.json        # Scene config (layers, variants, pivots)
      *.png             # All assets as PNG
```

## Two Puppet Systems

### Classic (SVG) — `/classic`
- Parametric SVG puppet with mouth, eyes, emotions, blinking
- Actions: moveTo, lookAt, lookForward, say, emotion, wait
- Eye tracking toward stage coordinates

### Scene (Image-based) — `/scene`
- Layered PNG images composited with CSS positioning
- Each layer has: position, size, z-order, role, pivot point
- Head layer swaps between emotion variants and mouth shapes
- Background layer can swap between variants
- CSS animations per body part (idle, walk, talk)
- Actions: moveTo, say, emotion, wait, background

## Scene System

### Scene Config (`scene.json`)
- `layers[]` — ordered image layers with role (background, character, head)
- `headVariants` — emotion → image filename mapping
- `mouthVariants` — mouth shape (D, E, H) → image filename
- `bgVariants` — background variant → image filename
- `canvas` — width/height of the composition

### Layer Roles
- `background` — static bg, can swap variants
- `character` — body parts (body, legs, tail) with per-part animation
- `head` — swappable head images for emotions and lip sync

### Pivot Points
- Normalized `[0-1, 0-1]` coordinates stored per layer in scene.json
- Used as CSS `transform-origin` for animations
- Head layer pivot is inherited by all headVariants and mouthVariants
- Editable in scene editor via click or drag on preview/composition

### Programmatic Rig Animation (`lib/use-scene-rig.ts`)
Replaces CSS keyframes with a RAF-driven procedural animation system:
- **Bone hierarchy via DOM nesting**: body sway wrapper cascades transforms to head/tail children
- **Organic motion**: layered sine waves at incommensurate frequencies (√3, √5.8 ratios) → never-repeating
- **Spring physics for tail**: Hooke's law with damping creates natural follow-through
- **State blending**: exponential smoothing (`1 - e^(-speed×dt)`) for smooth idle↔talk↔walk transitions
- **Per-part transforms**: rig sway (body wrapper), head counter-sway, tail spring, body breathing (scaleY), legs weight shift
- **Z-order handling**: tail rendered in separate wrapper (behind legs) but same rig sway as body+head group

### Lip Sync (Phoneme Mapping)
Rhubarb Preston Blair phonemes → 3 mouth shapes:
- A/X → closed (use emotion head)
- B/C/E/F → D (small open)
- D/G → E (medium open)
- H → H (wide open)

## Scene Editor (`/scenes`)
- Visual layer composition with drag positioning
- Asset browser with hover preview (videos autoplay in grid thumbnails)
- Image cropping tool with proportional coordinates
- Background removal for images (fal.ai: BiRefNet, BRIA RMBG, RemBG)
- **Video BG removal** tool (ffmpeg colorkey → WebM VP9 with alpha)
- Pivot point editing (click/drag on preview, Alt+click on composition)
- AI edit (Gemini, etc.)
- Magic wand, color fill, rotate, mirror tools
- Asset download, rename, duplicate, delete
- Layer property editing (position, size, z-order, role, visibility, lock)
- Cache busting after save operations
- Right panel tabs: Inspector (states/tools) + Script viewer

### Video Background Removal
Converts video with solid-color background to WebM with alpha transparency:
- **API**: `POST /api/video-bg-remove` — accepts base64 video, returns base64 WebM
- **Method**: ffmpeg `colorkey` filter (keys out a specific color and produces alpha channel)
- **Codec**: VP9 (`libvpx-vp9`) with `yuva420p` pixel format and `-auto-alt-ref 0` (required for VP9 alpha)
- **Parameters**: key color (black/green/blue/white), similarity (0.01-0.5), blend (0-0.5)
- **CLI equivalent**:
  ```bash
  ffmpeg -i input.mp4 \
    -vf "colorkey=color=0x000000:similarity=0.1:blend=0.1,format=yuva420p" \
    -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -b:v 2M -an \
    output.webm
  ```
- Available as "Video BG" tool in the scene editor (shows only for video assets)

## Environment Variables (.env.local)

```
ELEVENLABS_API_KEY=...
ELEVENLABS_VOICE_ID=N2lVS1w4EtoT3dr4eOWO
RHUBARB_PATH=/Users/avio/bin/rhubarb
OPENAI_API_KEY=...
FAL_KEY=...              # fal.ai key for BG removal / AI edit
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
