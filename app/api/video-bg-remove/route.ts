import { NextRequest, NextResponse } from 'next/server'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { writeFile, readFile, unlink, mkdtemp } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'

const exec = promisify(execFile)

interface VideoConvertRequest {
  /** base64-encoded source video */
  videoBase64: string
  /** source mime type (video/mp4, video/webm, etc.) */
  mimeType: string
  /** hex color to key out, e.g. "000000" for black */
  keyColor?: string
  /** colorkey similarity 0.0-1.0 (higher = more aggressive) */
  similarity?: number
  /** colorkey blend 0.0-1.0 (edge softness) */
  blend?: number
}

export async function POST(req: NextRequest) {
  let tmpDir = ''
  try {
    const body: VideoConvertRequest = await req.json()
    if (!body.videoBase64) {
      return NextResponse.json({ error: 'No video data' }, { status: 400 })
    }

    const keyColor = body.keyColor || '000000'
    const similarity = body.similarity ?? 0.1
    const blend = body.blend ?? 0.1

    // Write source video to temp file
    tmpDir = await mkdtemp(join(tmpdir(), 'vbgr-'))
    const ext = body.mimeType?.includes('webm') ? '.webm' : '.mp4'
    const inputPath = join(tmpDir, `input${ext}`)
    const outputPath = join(tmpDir, 'output.webm')
    const buf = Buffer.from(body.videoBase64, 'base64')
    await writeFile(inputPath, buf)

    // Run ffmpeg with colorkey filter → WebM VP9 with alpha
    await exec('ffmpeg', [
      '-i', inputPath,
      '-vf', `colorkey=color=0x${keyColor}:similarity=${similarity}:blend=${blend},format=yuva420p`,
      '-c:v', 'libvpx-vp9',
      '-pix_fmt', 'yuva420p',
      '-auto-alt-ref', '0',
      '-b:v', '2M',
      '-an',
      '-y',
      outputPath,
    ], { timeout: 120_000 })

    const outBuf = await readFile(outputPath)
    const outBase64 = outBuf.toString('base64')

    // Cleanup
    await Promise.all([unlink(inputPath), unlink(outputPath)]).catch(() => {})

    return NextResponse.json({
      videoBase64: outBase64,
      mimeType: 'video/webm',
      size: outBuf.length,
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Video conversion failed' },
      { status: 500 },
    )
  }
}
