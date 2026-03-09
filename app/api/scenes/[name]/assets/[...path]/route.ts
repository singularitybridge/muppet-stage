import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const SCENES_DIR = path.join(process.cwd(), 'scenes')
const LEGACY_SCENES_DIR = path.join(process.cwd(), 'public', 'scenes')

const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string; path: string[] }> },
) {
  const { name, path: segments } = await params
  const relativePath = segments.join('/')

  // Try new actor-based scenes/ folder first
  let filePath = path.join(SCENES_DIR, name, relativePath)

  // Fall back to legacy public/scenes/[name]/assets/ (flat structure)
  if (!fs.existsSync(filePath)) {
    // The relative path might be nested like "actors/cat/body/assets/cat-body.png"
    // In legacy mode, assets are flat at public/scenes/[name]/assets/[filename]
    const filename = segments[segments.length - 1]
    filePath = path.join(LEGACY_SCENES_DIR, name, 'assets', filename)
  }

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'Asset not found' }, { status: 404 })
  }

  const ext = path.extname(filePath).toLowerCase()
  const contentType = MIME_TYPES[ext] || 'application/octet-stream'
  const buffer = fs.readFileSync(filePath)

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    },
  })
}
