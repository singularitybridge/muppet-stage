import { NextRequest, NextResponse } from 'next/server'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { writeFile, readFile, unlink } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { randomUUID } from 'crypto'

const exec = promisify(execFile)

// Preston Blair → mouthOpen (0–1)
const MOUTH_MAP: Record<string, number> = {
  X: 0.00,  // silence
  B: 0.05,  // lips together (b, m, p)
  F: 0.18,  // teeth on lip (f, v)
  C: 0.38,  // relaxed open
  D: 0.48,  // tongue up (d, n, t, l)
  H: 0.52,  // rounded (w, oo)
  E: 0.62,  // wide/teeth (ee, ay)
  G: 0.68,  // back of throat (k, g)
  A: 0.88,  // wide open (ah)
}

export async function POST(req: NextRequest) {
  const { text } = await req.json() as { text: string }

  const id  = randomUUID()
  const mp3 = join(tmpdir(), `${id}.mp3`)
  const wav = join(tmpdir(), `${id}.wav`)

  try {
    // ── 1. ElevenLabs TTS → MP3 ────────────────────────────────────────────
    const ttsRes = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${process.env.ELEVENLABS_VOICE_ID}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY!,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_turbo_v2',
          voice_settings: { stability: 0.55, similarity_boost: 0.78, style: 0.35, use_speaker_boost: true },
        }),
      }
    )

    if (!ttsRes.ok) {
      const err = await ttsRes.text()
      return NextResponse.json({ error: `ElevenLabs error: ${err}` }, { status: 500 })
    }

    const mp3Buf = Buffer.from(await ttsRes.arrayBuffer())
    await writeFile(mp3, mp3Buf)

    // ── 2. MP3 → WAV via ffmpeg (rhubarb needs WAV) ────────────────────────
    await exec('ffmpeg', ['-y', '-i', mp3, '-ar', '16000', '-ac', '1', '-f', 'wav', wav])

    // ── 3. Rhubarb lip sync analysis ───────────────────────────────────────
    const rhubarbBin = process.env.RHUBARB_PATH || `${process.env.HOME}/bin/rhubarb`
    const { stdout } = await exec(rhubarbBin, [
      '-f', 'json',
      '--recognizer', 'phonetic',   // no CMU dict needed, works offline
      '--quiet',
      wav,
    ])

    const { mouthCues } = JSON.parse(stdout) as {
      mouthCues: Array<{ start: number; end: number; value: string }>
    }

    // Map Rhubarb cues to mouthOpen values
    const phonemes = mouthCues.map(cue => ({
      start: cue.start,
      end:   cue.end,
      value: cue.value,
      open:  MOUTH_MAP[cue.value] ?? 0.4,
    }))

    // ── 4. Return base64 audio + phonemes ──────────────────────────────────
    const audio = mp3Buf.toString('base64')
    return NextResponse.json({ audio, phonemes })

  } catch (e) {
    console.error('[speak] error:', e)
    return NextResponse.json({ error: String(e) }, { status: 500 })
  } finally {
    // Cleanup temp files
    await Promise.allSettled([unlink(mp3), unlink(wav)])
  }
}
