import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const SCENES_DIR = path.join(process.cwd(), 'public', 'scenes')

export async function POST(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  const assetsDir = path.join(SCENES_DIR, name, 'assets')

  if (!fs.existsSync(assetsDir)) {
    return NextResponse.json({ error: 'Scene not found' }, { status: 404 })
  }

  const { filename, dataUrl } = await req.json()
  if (!filename || !dataUrl) {
    return NextResponse.json({ error: 'filename and dataUrl required' }, { status: 400 })
  }

  // Sanitize filename
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '_')
  const base64 = dataUrl.split(',')[1]
  const buffer = Buffer.from(base64, 'base64')

  fs.writeFileSync(path.join(assetsDir, safe), buffer)

  return NextResponse.json({ ok: true, filename: safe })
}
