import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const SCENES_DIR = path.join(process.cwd(), 'public', 'scenes')

export async function GET(_req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  const sceneDir = path.join(SCENES_DIR, name)
  const configPath = path.join(sceneDir, 'scene.json')
  const assetsDir = path.join(sceneDir, 'assets')

  if (!fs.existsSync(sceneDir)) {
    return NextResponse.json({ error: 'Scene not found' }, { status: 404 })
  }

  // Read config
  let config = null
  if (fs.existsSync(configPath)) {
    config = JSON.parse(fs.readFileSync(configPath, 'utf-8'))
  }

  // List assets
  let assets: string[] = []
  if (fs.existsSync(assetsDir)) {
    assets = fs.readdirSync(assetsDir).filter(f =>
      /\.(png|jpg|jpeg|webp|svg)$/i.test(f)
    )
  }

  return NextResponse.json({ config, assets, slug: name })
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  const sceneDir = path.join(SCENES_DIR, name)
  const configPath = path.join(sceneDir, 'scene.json')

  if (!fs.existsSync(sceneDir)) {
    return NextResponse.json({ error: 'Scene not found' }, { status: 404 })
  }

  const body = await req.json()
  fs.writeFileSync(configPath, JSON.stringify(body, null, 2))

  return NextResponse.json({ ok: true })
}
