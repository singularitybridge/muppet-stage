import { NextRequest, NextResponse } from 'next/server'
import { fal } from '@fal-ai/client'

export async function POST(req: NextRequest) {
  const falKey = process.env.FAL_KEY
  if (!falKey) return NextResponse.json({ error: 'FAL_KEY not configured' }, { status: 500 })

  fal.config({ credentials: falKey })

  const { imageDataUrl, maskDataUrl } = await req.json()
  if (!imageDataUrl || !maskDataUrl) {
    return NextResponse.json({ error: 'imageDataUrl and maskDataUrl required' }, { status: 400 })
  }

  try {
    async function uploadDataUrl(dataUrl: string): Promise<string> {
      const base64Data = dataUrl.split(',')[1]
      const buffer = Buffer.from(base64Data, 'base64')
      const blob = new Blob([new Uint8Array(buffer)], { type: 'image/png' })
      return await fal.storage.upload(blob)
    }

    const [imageUrl, maskUrl] = await Promise.all([
      uploadDataUrl(imageDataUrl),
      uploadDataUrl(maskDataUrl),
    ])

    // Use SDXL inpainting with very low guidance to preserve cartoon art style
    const result = await fal.subscribe('fal-ai/inpaint' as any, {
      input: {
        model_name: 'diffusers/stable-diffusion-xl-1.0-inpainting-0.1',
        image_url: imageUrl,
        mask_url: maskUrl,
        prompt: 'flat color fur texture, same style, no details',
        negative_prompt: 'eyes, pupils, iris, new features, realistic, photographic, different style, face, expression',
        guidance_scale: 1.5,
        num_inference_steps: 15,
      },
    })

    const data = result.data as any
    console.log('Inpaint response keys:', Object.keys(data))
    const outputUrl = data?.images?.[0]?.url || data?.image?.url
    if (!outputUrl) throw new Error(`No image returned. Keys: ${Object.keys(data)}`)

    const res = await fetch(outputUrl)
    const buf = await res.arrayBuffer()
    const base64 = Buffer.from(buf).toString('base64')

    return NextResponse.json({
      resultDataUrl: `data:image/png;base64,${base64}`,
    })
  } catch (error: any) {
    const detail = error?.body?.detail || error?.body?.message || error?.message || 'Inpainting failed'
    const msg = typeof detail === 'string' ? detail : JSON.stringify(detail)
    console.error('Inpaint error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
