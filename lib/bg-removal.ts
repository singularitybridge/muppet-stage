import { fal } from '@fal-ai/client'

export type BgModel = 'birefnet' | 'bria-rmbg' | 'rembg'

export interface BgModelInfo {
  id: BgModel
  name: string
  endpoint: string
  speed: string
}

export const BG_MODELS: BgModelInfo[] = [
  { id: 'birefnet', name: 'BiRefNet', endpoint: 'fal-ai/birefnet', speed: '~3s' },
  { id: 'bria-rmbg', name: 'BRIA RMBG 2.0', endpoint: 'fal-ai/bria/background/remove', speed: '~2s' },
  { id: 'rembg', name: 'RemBG', endpoint: 'fal-ai/imageutils/rembg', speed: '~1.5s' },
]

export interface BgResult {
  model: BgModel
  imageBytes?: string   // base64 PNG
  loading: boolean
  error?: string
  time?: number         // seconds
}

async function uploadToFal(dataUrl: string): Promise<string> {
  const base64Data = dataUrl.split(',')[1]
  const mimeType = dataUrl.match(/data:([^;]+);/)?.[1] || 'image/png'
  const buffer = Buffer.from(base64Data, 'base64')
  const blob = new Blob([buffer], { type: mimeType })
  return await fal.storage.upload(blob)
}

export async function removeBackground(model: BgModel, imageDataUrl: string, falKey: string): Promise<BgResult> {
  const start = Date.now()
  try {
    fal.config({ credentials: falKey })
    const url = await uploadToFal(imageDataUrl)

    let imageUrl: string
    if (model === 'birefnet') {
      const r = await fal.subscribe('fal-ai/birefnet', {
        input: { image_url: url, model: 'General Use (Light)', operating_resolution: '1024x1024', output_format: 'png' },
      })
      imageUrl = r.data?.image?.url
    } else if (model === 'bria-rmbg') {
      const r = await fal.subscribe('fal-ai/bria/background/remove' as any, { input: { image_url: url } })
      imageUrl = r.data?.image?.url
    } else {
      const r = await fal.subscribe('fal-ai/imageutils/rembg', { input: { image_url: url } })
      imageUrl = r.data?.image?.url
    }

    if (!imageUrl) throw new Error('No image URL in response')

    const res = await fetch(imageUrl)
    const buf = await res.arrayBuffer()
    const base64 = Buffer.from(buf).toString('base64')

    return { model, imageBytes: base64, loading: false, time: (Date.now() - start) / 1000 }
  } catch (error: any) {
    let msg = 'Background removal failed'
    if (error?.body?.detail) msg = error.body.detail
    else if (error?.body?.message) msg = error.body.message
    else if (error?.message) msg = error.message
    return { model, loading: false, error: msg }
  }
}
