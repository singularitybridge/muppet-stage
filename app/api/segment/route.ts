import { NextRequest, NextResponse } from 'next/server'
import { fal } from '@fal-ai/client'

export async function POST(req: NextRequest) {
  const falKey = process.env.FAL_KEY
  if (!falKey) return NextResponse.json({ error: 'FAL_KEY not configured' }, { status: 500 })

  fal.config({ credentials: falKey })

  const { imageDataUrl, point } = await req.json()
  if (!imageDataUrl || !point) {
    return NextResponse.json({ error: 'imageDataUrl and point required' }, { status: 400 })
  }

  try {
    // Upload full image
    const base64Data = imageDataUrl.split(',')[1]
    const buffer = Buffer.from(base64Data, 'base64')
    const blob = new Blob([new Uint8Array(buffer)], { type: 'image/png' })
    const imageUrl = await fal.storage.upload(blob)

    // Call SAM 2 with a single point on the full image
    const result = await fal.subscribe('fal-ai/sam2/image', {
      input: {
        image_url: imageUrl,
        prompts: [{ point: { x: point.x, y: point.y }, label: point.label } as any],
      },
    })

    const maskUrl = (result.data as any)?.image?.url
    if (!maskUrl) throw new Error('No mask returned from SAM 2')

    // Download mask and return as data URL
    const maskRes = await fetch(maskUrl)
    const maskBuf = Buffer.from(await maskRes.arrayBuffer())
    const maskBase64 = maskBuf.toString('base64')

    return NextResponse.json({
      maskDataUrl: `data:image/png;base64,${maskBase64}`,
    })
  } catch (error: any) {
    const msg = error?.body?.detail || error?.body?.message || error?.message || 'Segmentation failed'
    console.error('Segment error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
