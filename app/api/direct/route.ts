import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { isActorScene } from '@/lib/scene-assembler'
import { getSceneCapabilities, generateDirectorPrompt } from '@/lib/prompt-generator'

const SCENES_DIR = join(process.cwd(), 'scenes')

export async function POST(req: NextRequest) {
  const { prompt, mode, scene } = (await req.json()) as {
    prompt: string
    mode?: string
    scene?: string
  }

  const sceneSlug = scene || 'cat-stage'
  let systemPrompt: string

  // Try dynamic prompt from actor manifests
  const scenePath = join(SCENES_DIR, sceneSlug)
  if (await isActorScene(scenePath)) {
    const caps = await getSceneCapabilities(scenePath)
    systemPrompt = generateDirectorPrompt(caps)
  } else {
    // Fall back to static prompt file
    const promptFile = mode === 'scene' ? 'director-scene.md' : 'director-classic.md'
    systemPrompt = await readFile(
      join(process.cwd(), 'prompts', promptFile),
      'utf-8',
    )
  }

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4.1',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        temperature: 0.9,
        response_format: { type: 'json_object' },
      }),
    })

    if (!res.ok) {
      const err = await res.text()
      return NextResponse.json({ error: `OpenAI error: ${err}` }, { status: 500 })
    }

    const data = (await res.json()) as {
      choices: Array<{ message: { content: string } }>
    }

    const content = data.choices[0].message.content
    const parsed = JSON.parse(content)

    const script = Array.isArray(parsed)
      ? parsed
      : parsed.script || parsed.actions || []

    return NextResponse.json({ script })
  } catch (e) {
    console.error('[direct] error:', e)
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
