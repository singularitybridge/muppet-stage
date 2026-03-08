import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { assembleScene, isActorScene } from '@/lib/scene-assembler'
import { disassembleScene } from '@/lib/scene-disassembler'

const SCENES_DIR = path.join(process.cwd(), 'scenes')
const LEGACY_SCENES_DIR = path.join(process.cwd(), 'public', 'scenes')

export async function GET(_req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params

  // Try new actor-based folder first
  const actorSceneDir = path.join(SCENES_DIR, name)
  if (fs.existsSync(actorSceneDir) && await isActorScene(actorSceneDir)) {
    try {
      const { config, assets, actorNodePaths } = await assembleScene(actorSceneDir)
      return NextResponse.json({ config, assets, actorNodePaths, slug: name })
    } catch (err) {
      return NextResponse.json(
        { error: `Failed to assemble scene: ${err instanceof Error ? err.message : err}` },
        { status: 500 },
      )
    }
  }

  // Fall back to legacy public/scenes/
  const legacyDir = path.join(LEGACY_SCENES_DIR, name)
  if (!fs.existsSync(legacyDir)) {
    return NextResponse.json({ error: 'Scene not found' }, { status: 404 })
  }

  const configPath = path.join(legacyDir, 'scene.json')
  let config = null
  if (fs.existsSync(configPath)) {
    config = JSON.parse(fs.readFileSync(configPath, 'utf-8'))
  }

  let assets: string[] = []
  const assetsDir = path.join(legacyDir, 'assets')
  if (fs.existsSync(assetsDir)) {
    assets = fs.readdirSync(assetsDir).filter(f =>
      /\.(png|jpg|jpeg|webp|svg)$/i.test(f)
    )
  }

  return NextResponse.json({ config, assets, slug: name })
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  const body = await req.json()

  // Try actor-based folder first
  const actorSceneDir = path.join(SCENES_DIR, name)
  if (fs.existsSync(actorSceneDir) && await isActorScene(actorSceneDir)) {
    try {
      await disassembleScene(body, actorSceneDir)
      return NextResponse.json({ ok: true })
    } catch (err) {
      return NextResponse.json(
        { error: `Failed to save scene: ${err instanceof Error ? err.message : err}` },
        { status: 500 },
      )
    }
  }

  // Fall back to legacy path
  const legacyDir = path.join(LEGACY_SCENES_DIR, name)
  if (!fs.existsSync(legacyDir)) {
    return NextResponse.json({ error: 'Scene not found' }, { status: 404 })
  }

  const configPath = path.join(legacyDir, 'scene.json')
  fs.writeFileSync(configPath, JSON.stringify(body, null, 2))

  return NextResponse.json({ ok: true })
}
