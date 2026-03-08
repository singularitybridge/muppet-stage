import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const SCENES_DIR = path.join(process.cwd(), 'scenes')
const LEGACY_SCENES_DIR = path.join(process.cwd(), 'public', 'scenes')

export async function GET() {
  try {
    const found = new Map<string, { slug: string; name: string; hasConfig: boolean }>()

    // Scan new scenes/ directory first
    if (fs.existsSync(SCENES_DIR)) {
      const entries = fs.readdirSync(SCENES_DIR, { withFileTypes: true })
      for (const e of entries) {
        if (!e.isDirectory()) continue
        const configPath = path.join(SCENES_DIR, e.name, 'scene.json')
        let config = null
        if (fs.existsSync(configPath)) {
          config = JSON.parse(fs.readFileSync(configPath, 'utf-8'))
        }
        found.set(e.name, { slug: e.name, name: config?.name ?? e.name, hasConfig: !!config })
      }
    }

    // Scan legacy public/scenes/ for any not already found
    if (fs.existsSync(LEGACY_SCENES_DIR)) {
      const entries = fs.readdirSync(LEGACY_SCENES_DIR, { withFileTypes: true })
      for (const e of entries) {
        if (!e.isDirectory() || found.has(e.name)) continue
        const configPath = path.join(LEGACY_SCENES_DIR, e.name, 'scene.json')
        let config = null
        if (fs.existsSync(configPath)) {
          config = JSON.parse(fs.readFileSync(configPath, 'utf-8'))
        }
        found.set(e.name, { slug: e.name, name: config?.name ?? e.name, hasConfig: !!config })
      }
    }

    return NextResponse.json({ scenes: Array.from(found.values()) })
  } catch {
    return NextResponse.json({ scenes: [] })
  }
}
