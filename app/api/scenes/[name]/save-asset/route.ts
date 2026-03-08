import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const SCENES_DIR = path.join(process.cwd(), 'scenes')
const LEGACY_SCENES_DIR = path.join(process.cwd(), 'public', 'scenes')

export async function POST(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  try {
    const { name } = await params
    const { filename, dataUrl } = await req.json()
    if (!filename || !dataUrl) {
      return NextResponse.json({ error: 'filename and dataUrl required' }, { status: 400 })
    }

    const base64 = dataUrl.split(',')[1]
    if (!base64) {
      return NextResponse.json({ error: 'Invalid dataUrl format' }, { status: 400 })
    }
    const buffer = Buffer.from(base64, 'base64')

    // filename may be a nested path like "actors/cat/head/face/assets/foo.png"
    // Try writing to actor-based scenes/ folder first
    const actorPath = path.join(SCENES_DIR, name, filename)
    const actorDir = path.dirname(actorPath)

    if (fs.existsSync(actorDir)) {
      const basename = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_')
      fs.writeFileSync(path.join(actorDir, basename), buffer)
      const dir = path.dirname(filename)
      const safePath = dir === '.' ? basename : `${dir}/${basename}`
      return NextResponse.json({ ok: true, filename: safePath })
    }

    // Fall back to legacy flat structure
    const legacyDir = path.join(LEGACY_SCENES_DIR, name, 'assets')
    if (!fs.existsSync(legacyDir)) {
      return NextResponse.json({ error: 'Scene not found' }, { status: 404 })
    }
    const safe = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_')
    fs.writeFileSync(path.join(legacyDir, safe), buffer)
    return NextResponse.json({ ok: true, filename: safe })
  } catch (err: any) {
    console.error('[save-asset] error:', err)
    return NextResponse.json({ error: err?.message || 'Save failed' }, { status: 500 })
  }
}
