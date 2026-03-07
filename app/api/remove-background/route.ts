import { NextRequest } from 'next/server'
import { removeBackground, BgModel } from '@/lib/bg-removal'

const VALID: BgModel[] = ['birefnet', 'bria-rmbg', 'rembg']

export async function POST(req: NextRequest) {
  const falKey = process.env.FAL_KEY
  if (!falKey) return new Response(JSON.stringify({ error: 'FAL_KEY not configured' }), { status: 500 })

  const { models, imageDataUrl } = await req.json()
  if (!models?.length) return new Response(JSON.stringify({ error: 'No models selected' }), { status: 400 })
  if (!imageDataUrl) return new Response(JSON.stringify({ error: 'No image' }), { status: 400 })

  for (const m of models) {
    if (!VALID.includes(m)) return new Response(JSON.stringify({ error: `Invalid model: ${m}` }), { status: 400 })
  }

  // SSE stream
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
      send({ type: 'start', models })

      await Promise.all(
        models.map(async (model: BgModel) => {
          const result = await removeBackground(model, imageDataUrl, falKey)
          send({ type: 'result', result })
        })
      )

      send({ type: 'done' })
      controller.close()
    },
  })

  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' },
  })
}
