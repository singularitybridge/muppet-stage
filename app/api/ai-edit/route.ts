import { NextRequest, NextResponse } from 'next/server'
import { fal } from '@fal-ai/client'
import sharp from 'sharp'
import { EDIT_MODELS } from '@/lib/ai-edit-models'

export const maxDuration = 120

async function uploadImageToFal(imageDataUrl: string): Promise<string> {
  const base64Data = imageDataUrl.split(',')[1]
  const buffer = Buffer.from(base64Data, 'base64')
  const blob = new Blob([new Uint8Array(buffer)], { type: 'image/png' })
  return await fal.storage.upload(blob)
}

function enhancePrompt(prompt: string): string {
  return `Edit this existing image while strictly preserving the original composition, layout, and structure. ${prompt}. IMPORTANT: Keep the same overall layout, proportions, and style. Only modify exactly what was requested. Do NOT generate a completely new image - edit the provided source image.`
}

async function editWithModel(
  modelId: string,
  uploadedImageUrl: string,
  prompt: string
): Promise<{ imageUrl: string }> {
  const model = EDIT_MODELS.find(m => m.id === modelId)
  if (!model) throw new Error(`Unknown model: ${modelId}`)

  const enhancedPrompt = enhancePrompt(prompt)

  // Most models use image_urls array; Reve uses singular image_url
  const useSingularUrl = modelId === 'reve-edit'

  const input: any = { prompt: enhancedPrompt }
  if (useSingularUrl) {
    input.image_url = uploadedImageUrl
  } else {
    input.image_urls = [uploadedImageUrl]
  }
  if (modelId.startsWith('gemini')) {
    input.num_images = 1
    input.output_format = 'png'
  }

  const result = await fal.subscribe(model.endpoint as any, { input })

  const imageUrl = (result.data as any)?.images?.[0]?.url
  if (!imageUrl) throw new Error(`No image returned from ${model.name}`)

  return { imageUrl }
}

export async function POST(req: NextRequest) {
  const falKey = process.env.FAL_KEY
  if (!falKey) return NextResponse.json({ error: 'FAL_KEY not configured' }, { status: 500 })

  fal.config({ credentials: falKey })

  const { models, imageDataUrl, editPrompt, expand } = await req.json()

  if (!models?.length || !imageDataUrl || !editPrompt) {
    return NextResponse.json({ error: 'models, imageDataUrl, and editPrompt required' }, { status: 400 })
  }

  // expand: { top, right, bottom, left } in pixels (optional)
  const pad = {
    top: Math.max(0, expand?.top ?? 0),
    right: Math.max(0, expand?.right ?? 0),
    bottom: Math.max(0, expand?.bottom ?? 0),
    left: Math.max(0, expand?.left ?? 0),
  }
  const hasExpand = pad.top + pad.right + pad.bottom + pad.left > 0

  try {
    // Get original image dimensions
    const origBase64 = imageDataUrl.split(',')[1]
    const origBuffer = Buffer.from(origBase64, 'base64')
    const origMeta = await sharp(origBuffer).metadata()
    const origW = origMeta.width!
    const origH = origMeta.height!

    // If expanding, pad the image with solid background before uploading
    let uploadBuffer: Buffer = origBuffer
    let targetW = origW
    let targetH = origH

    if (hasExpand) {
      targetW = origW + pad.left + pad.right
      targetH = origH + pad.top + pad.bottom

      uploadBuffer = await sharp(origBuffer)
        .extend({
          top: pad.top,
          bottom: pad.bottom,
          left: pad.left,
          right: pad.right,
          background: { r: 30, g: 30, b: 30, alpha: 1 },
        })
        .png()
        .toBuffer()
    }

    // Upload (possibly expanded) image once, reuse for all models
    const expandedDataUrl = hasExpand
      ? `data:image/png;base64,${uploadBuffer.toString('base64')}`
      : imageDataUrl
    const uploadedImageUrl = await uploadImageToFal(expandedDataUrl)

    // Run all models in parallel
    const results = await Promise.all(
      models.map(async (modelId: string) => {
        const startTime = Date.now()
        try {
          const { imageUrl } = await editWithModel(modelId, uploadedImageUrl, editPrompt)

          // Fetch result
          const res = await fetch(imageUrl)
          const buf = Buffer.from(await res.arrayBuffer())

          // Resize to match target dimensions (original or expanded)
          const resized = await sharp(buf)
            .resize(targetW, targetH, { fit: 'fill' })
            .png()
            .toBuffer()

          return {
            model: modelId,
            imageBytes: resized.toString('base64'),
            mimeType: 'image/png',
            time: (Date.now() - startTime) / 1000,
            width: targetW,
            height: targetH,
          }
        } catch (error: any) {
          const detail = error?.body?.detail || error?.body?.message || error?.message || 'Edit failed'
          const msg = typeof detail === 'string' ? detail : JSON.stringify(detail)
          console.error(`AI Edit error (${modelId}):`, msg)
          return {
            model: modelId,
            error: msg,
            time: (Date.now() - startTime) / 1000,
          }
        }
      })
    )

    return NextResponse.json({ results, expanded: hasExpand, targetW, targetH })
  } catch (error: any) {
    const msg = error?.message || 'AI edit failed'
    console.error('AI Edit error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
