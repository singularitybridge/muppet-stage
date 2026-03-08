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

  const { oldFilename, newFilename } = await req.json()
  if (!oldFilename || !newFilename) {
    return NextResponse.json({ error: 'oldFilename and newFilename required' }, { status: 400 })
  }

  const safeOld = oldFilename.replace(/[^a-zA-Z0-9._-]/g, '_')
  const safeNew = newFilename.replace(/[^a-zA-Z0-9._-]/g, '_')
  const oldPath = path.join(assetsDir, safeOld)
  const newPath = path.join(assetsDir, safeNew)

  if (!fs.existsSync(oldPath)) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 })
  }

  if (fs.existsSync(newPath)) {
    return NextResponse.json({ error: 'A file with that name already exists' }, { status: 409 })
  }

  fs.renameSync(oldPath, newPath)

  // Update scene config if the asset is referenced in layers or variants
  const configPath = path.join(SCENES_DIR, name, 'scene.json')
  if (fs.existsSync(configPath)) {
    const configRaw = fs.readFileSync(configPath, 'utf-8')
    const updated = configRaw.replaceAll(safeOld, safeNew)
    fs.writeFileSync(configPath, updated)
  }

  return NextResponse.json({ ok: true, filename: safeNew })
}
