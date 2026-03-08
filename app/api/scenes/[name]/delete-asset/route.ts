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

  const { filename } = await req.json()
  if (!filename) {
    return NextResponse.json({ error: 'filename required' }, { status: 400 })
  }

  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = path.join(assetsDir, safe)

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 })
  }

  fs.unlinkSync(filePath)

  return NextResponse.json({ ok: true })
}
