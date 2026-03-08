// Region Clear — click-to-segment-to-clear pipeline utilities
// SAM 2 segmentation + LaMa inpainting, with client-side mask operations

export interface ClickPoint {
  x: number
  y: number
  label: 0 | 1 // 1 = foreground (include), 0 = background (exclude)
}

// Dilate a binary mask (white on black) by N pixels using canvas
export function dilateMask(maskDataUrl: string, iterations: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const w = img.width, h = img.height
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(0, 0, w, h)

      // Work with a boolean grid for speed
      let current = new Uint8Array(w * h)
      for (let i = 0; i < w * h; i++) {
        current[i] = data.data[i * 4] > 128 ? 1 : 0
      }

      for (let iter = 0; iter < iterations; iter++) {
        const next = new Uint8Array(current)
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (current[y * w + x]) {
              if (x > 0) next[y * w + x - 1] = 1
              if (x < w - 1) next[y * w + x + 1] = 1
              if (y > 0) next[(y - 1) * w + x] = 1
              if (y < h - 1) next[(y + 1) * w + x] = 1
            }
          }
        }
        current = next
      }

      // Write back
      for (let i = 0; i < w * h; i++) {
        const v = current[i] ? 255 : 0
        data.data[i * 4] = v
        data.data[i * 4 + 1] = v
        data.data[i * 4 + 2] = v
        data.data[i * 4 + 3] = 255
      }
      ctx.putImageData(data, 0, 0)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = reject
    img.src = maskDataUrl
  })
}

// Apply mask as transparency: where mask is white, make original image transparent
export function applyMaskAsTransparency(imageDataUrl: string, maskDataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const mask = new Image()
    let loaded = 0

    function onBothLoaded() {
      const w = img.width, h = img.height
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!

      // Draw original
      ctx.drawImage(img, 0, 0)
      const imgData = ctx.getImageData(0, 0, w, h)

      // Draw mask
      const maskCanvas = document.createElement('canvas')
      maskCanvas.width = w
      maskCanvas.height = h
      const mCtx = maskCanvas.getContext('2d')!
      mCtx.drawImage(mask, 0, 0, w, h)
      const maskData = mCtx.getImageData(0, 0, w, h)

      // Where mask is white, set alpha to 0
      for (let i = 0; i < w * h; i++) {
        if (maskData.data[i * 4] > 128) {
          imgData.data[i * 4 + 3] = 0
        }
      }

      ctx.putImageData(imgData, 0, 0)
      resolve(canvas.toDataURL('image/png'))
    }

    img.onload = () => { loaded++; if (loaded === 2) onBothLoaded() }
    mask.onload = () => { loaded++; if (loaded === 2) onBothLoaded() }
    img.onerror = reject
    mask.onerror = reject
    img.src = imageDataUrl
    mask.src = maskDataUrl
  })
}

// Create a colored overlay of the mask for preview
export function createMaskOverlay(maskDataUrl: string, color: [number, number, number] = [255, 0, 100], alpha = 0.4): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const w = img.width, h = img.height
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(0, 0, w, h)

      for (let i = 0; i < w * h; i++) {
        if (data.data[i * 4] > 128) {
          // Mask pixel → colored overlay
          data.data[i * 4] = color[0]
          data.data[i * 4 + 1] = color[1]
          data.data[i * 4 + 2] = color[2]
          data.data[i * 4 + 3] = Math.round(alpha * 255)
        } else {
          // Non-mask → fully transparent
          data.data[i * 4 + 3] = 0
        }
      }

      ctx.putImageData(data, 0, 0)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = reject
    img.src = maskDataUrl
  })
}

// Fill masked region with average color sampled from the mask boundary
// Works great for cartoon art — no AI needed, instant, preserves style perfectly
export function fillMaskWithSurrounding(imageDataUrl: string, maskDataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const mask = new Image()
    let loaded = 0

    function onBothLoaded() {
      const w = img.width, h = img.height
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const imgData = ctx.getImageData(0, 0, w, h)

      const maskCanvas = document.createElement('canvas')
      maskCanvas.width = w
      maskCanvas.height = h
      const mCtx = maskCanvas.getContext('2d')!
      mCtx.drawImage(mask, 0, 0, w, h)
      const maskData = mCtx.getImageData(0, 0, w, h)

      // Build mask boolean array
      const isMask = new Uint8Array(w * h)
      for (let i = 0; i < w * h; i++) {
        isMask[i] = maskData.data[i * 4] > 128 ? 1 : 0
      }

      // Find boundary pixels: non-mask pixels adjacent to mask pixels
      let rSum = 0, gSum = 0, bSum = 0, count = 0
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x
          if (isMask[idx]) continue // skip mask pixels
          // Check if adjacent to any mask pixel
          const neighbors = [
            y > 0 ? isMask[(y - 1) * w + x] : 0,
            y < h - 1 ? isMask[(y + 1) * w + x] : 0,
            x > 0 ? isMask[y * w + x - 1] : 0,
            x < w - 1 ? isMask[y * w + x + 1] : 0,
          ]
          if (neighbors.some(n => n)) {
            const pi = idx * 4
            // Only sample opaque pixels
            if (imgData.data[pi + 3] > 128) {
              rSum += imgData.data[pi]
              gSum += imgData.data[pi + 1]
              bSum += imgData.data[pi + 2]
              count++
            }
          }
        }
      }

      if (count === 0) {
        // Fallback: sample all non-mask pixels near mask center
        resolve(canvas.toDataURL('image/png'))
        return
      }

      const avgR = Math.round(rSum / count)
      const avgG = Math.round(gSum / count)
      const avgB = Math.round(bSum / count)

      // Fill mask pixels with average boundary color
      for (let i = 0; i < w * h; i++) {
        if (isMask[i]) {
          imgData.data[i * 4] = avgR
          imgData.data[i * 4 + 1] = avgG
          imgData.data[i * 4 + 2] = avgB
          imgData.data[i * 4 + 3] = 255
        }
      }

      ctx.putImageData(imgData, 0, 0)
      resolve(canvas.toDataURL('image/png'))
    }

    img.onload = () => { loaded++; if (loaded === 2) onBothLoaded() }
    mask.onload = () => { loaded++; if (loaded === 2) onBothLoaded() }
    img.onerror = reject
    mask.onerror = reject
    img.src = imageDataUrl
    mask.src = maskDataUrl
  })
}

// Union two masks (OR operation) — combines white regions from both
export function unionMasks(maskA: string, maskB: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const imgA = new Image()
    const imgB = new Image()
    let loaded = 0

    function onBothLoaded() {
      const w = Math.max(imgA.width, imgB.width)
      const h = Math.max(imgA.height, imgB.height)
      const canvasA = document.createElement('canvas')
      canvasA.width = w; canvasA.height = h
      const ctxA = canvasA.getContext('2d')!
      ctxA.drawImage(imgA, 0, 0, w, h)
      const dataA = ctxA.getImageData(0, 0, w, h)

      const canvasB = document.createElement('canvas')
      canvasB.width = w; canvasB.height = h
      const ctxB = canvasB.getContext('2d')!
      ctxB.drawImage(imgB, 0, 0, w, h)
      const dataB = ctxB.getImageData(0, 0, w, h)

      // OR: if either mask is white, result is white
      for (let i = 0; i < w * h; i++) {
        const pi = i * 4
        const aWhite = dataA.data[pi] > 128
        const bWhite = dataB.data[pi] > 128
        const v = (aWhite || bWhite) ? 255 : 0
        dataA.data[pi] = v
        dataA.data[pi + 1] = v
        dataA.data[pi + 2] = v
        dataA.data[pi + 3] = 255
      }

      ctxA.putImageData(dataA, 0, 0)
      resolve(canvasA.toDataURL('image/png'))
    }

    imgA.onload = () => { loaded++; if (loaded === 2) onBothLoaded() }
    imgB.onload = () => { loaded++; if (loaded === 2) onBothLoaded() }
    imgA.onerror = reject
    imgB.onerror = reject
    imgA.src = maskA
    imgB.src = maskB
  })
}

// Convert image URL/path to data URL
export function imageToDataUrl(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = reject
    img.src = src
  })
}
