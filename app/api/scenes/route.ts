import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const SCENES_DIR = path.join(process.cwd(), 'public', 'scenes')

export async function GET() {
  try {
    const entries = fs.readdirSync(SCENES_DIR, { withFileTypes: true })
    const scenes = entries
      .filter(e => e.isDirectory())
      .map(e => {
        const configPath = path.join(SCENES_DIR, e.name, 'scene.json')
        let config = null
        if (fs.existsSync(configPath)) {
          config = JSON.parse(fs.readFileSync(configPath, 'utf-8'))
        }
        return {
          slug: e.name,
          name: config?.name ?? e.name,
          hasConfig: !!config,
        }
      })
    return NextResponse.json({ scenes })
  } catch {
    return NextResponse.json({ scenes: [] })
  }
}
