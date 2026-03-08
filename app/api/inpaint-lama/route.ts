import { NextRequest, NextResponse } from 'next/server'

const LAMA_VERSION = '2b91ca2340801c2a5be745612356fac36a17f698354a07f48a62d564d3b3a7a0'

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN
  if (!token) return NextResponse.json({ error: 'REPLICATE_API_TOKEN not configured' }, { status: 500 })

  const { imageDataUrl, maskDataUrl } = await req.json()
  if (!imageDataUrl || !maskDataUrl) {
    return NextResponse.json({ error: 'imageDataUrl and maskDataUrl required' }, { status: 400 })
  }

  try {
    // Create prediction with data URLs (Replicate accepts data URIs)
    const createRes = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: LAMA_VERSION,
        input: {
          image: imageDataUrl,
          mask: maskDataUrl,
        },
      }),
    })

    if (!createRes.ok) {
      const err = await createRes.text()
      throw new Error(`Replicate create failed (${createRes.status}): ${err.slice(0, 300)}`)
    }

    let prediction = await createRes.json()

    // Poll for completion
    while (prediction.status !== 'succeeded' && prediction.status !== 'failed' && prediction.status !== 'canceled') {
      await new Promise(r => setTimeout(r, 1500))
      const pollRes = await fetch(prediction.urls.get, {
        headers: { 'Authorization': `Bearer ${token}` },
      })
      prediction = await pollRes.json()
    }

    if (prediction.status !== 'succeeded') {
      throw new Error(prediction.error || `Prediction ${prediction.status}`)
    }

    const outputUrl = prediction.output
    if (!outputUrl || typeof outputUrl !== 'string') {
      throw new Error(`Unexpected output: ${JSON.stringify(prediction.output).slice(0, 200)}`)
    }

    const res = await fetch(outputUrl)
    const buf = await res.arrayBuffer()
    const base64 = Buffer.from(buf).toString('base64')

    return NextResponse.json({
      resultDataUrl: `data:image/png;base64,${base64}`,
    })
  } catch (error: any) {
    const msg = error?.message || 'LaMa inpainting failed'
    console.error('LaMa error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
