// Eye extraction — detect pupils in a cartoon character image,
// remove them (fill with surrounding color), and extract as separate layers.
// All processing done client-side via Canvas API.

export interface PupilInfo {
  index: number
  centerX: number
  centerY: number
  bounds: { x: number; y: number; w: number; h: number }
  size: number // pixel count
}

export interface EyeExtractionResult {
  eyelessDataUrl: string          // head with pupils filled in
  pupils: {
    info: PupilInfo
    dataUrl: string               // extracted pupil as transparent PNG
  }[]
  originalWidth: number
  originalHeight: number
}

interface Blob {
  center: [number, number]
  size: number
  pixels: [number, number][]
  bounds: { x1: number; y1: number; x2: number; y2: number }
}

function floodFill(
  mask: boolean[][],
  visited: boolean[][],
  startX: number,
  startY: number,
  w: number,
  h: number,
): [number, number][] {
  const stack: [number, number][] = [[startX, startY]]
  const pixels: [number, number][] = []

  while (stack.length > 0) {
    const [cx, cy] = stack.pop()!
    if (cx < 0 || cx >= w || cy < 0 || cy >= h) continue
    if (visited[cy][cx] || !mask[cy][cx]) continue
    visited[cy][cx] = true
    pixels.push([cx, cy])
    stack.push([cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1])
  }

  return pixels
}

function detectPupils(imageData: ImageData, darkThreshold = 80): Blob[] {
  const { width: w, height: h, data } = imageData

  // Build dark pixel mask
  const mask: boolean[][] = Array.from({ length: h }, () => Array(w).fill(false))
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3]
      if (a > 128 && r < darkThreshold && g < darkThreshold && b < darkThreshold) {
        mask[y][x] = true
      }
    }
  }

  // Find connected components
  const visited: boolean[][] = Array.from({ length: h }, () => Array(w).fill(false))
  const blobs: Blob[] = []

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y][x] && !visited[y][x]) {
        const pixels = floodFill(mask, visited, x, y, w, h)
        if (pixels.length < 10) continue

        const xs = pixels.map(p => p[0])
        const ys = pixels.map(p => p[1])
        const x1 = Math.min(...xs), y1 = Math.min(...ys)
        const x2 = Math.max(...xs), y2 = Math.max(...ys)
        const bw = x2 - x1, bh = y2 - y1

        // Filter: roughly circular/oval, small enough to be a pupil
        if (bw > 5 && bh > 5 && bw < 50 && bh < 50) {
          const ratio = Math.min(bw, bh) / Math.max(bw, bh)
          if (ratio > 0.3) {
            const cx = Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)
            const cy = Math.round(ys.reduce((a, b) => a + b, 0) / ys.length)
            blobs.push({ center: [cx, cy], size: pixels.length, pixels, bounds: { x1, y1, x2, y2 } })
          }
        }
      }
    }
  }

  // Keep only blobs in the face area (middle of image)
  const faceBlobs = blobs.filter(b =>
    b.center[1] > h * 0.2 && b.center[1] < h * 0.65 &&
    b.center[0] > w * 0.15 && b.center[0] < w * 0.85
  )

  // Return top 2 by size (the pupils)
  faceBlobs.sort((a, b) => b.size - a.size)
  const top = faceBlobs.slice(0, 2)
  // Sort left to right
  top.sort((a, b) => a.center[0] - b.center[0])
  return top
}

function sampleSurroundingColor(
  imageData: ImageData,
  cx: number,
  cy: number,
  pupilSet: Set<string>,
): [number, number, number] {
  const { width: w, height: h, data } = imageData
  const colors: [number, number, number][] = []

  for (let radius = 8; radius < 16; radius++) {
    for (let step = 0; step < 32; step++) {
      const angle = (2 * Math.PI * step) / 32
      const sx = Math.round(cx + radius * Math.cos(angle))
      const sy = Math.round(cy + radius * Math.sin(angle))
      if (sx < 0 || sx >= w || sy < 0 || sy >= h) continue
      if (pupilSet.has(`${sx},${sy}`)) continue
      const i = (sy * w + sx) * 4
      if (data[i + 3] > 128) {
        colors.push([data[i], data[i + 1], data[i + 2]])
      }
    }
  }

  if (colors.length === 0) return [230, 220, 200] // fallback beige
  const avg: [number, number, number] = [0, 0, 0]
  for (const c of colors) { avg[0] += c[0]; avg[1] += c[1]; avg[2] += c[2] }
  return [Math.round(avg[0] / colors.length), Math.round(avg[1] / colors.length), Math.round(avg[2] / colors.length)]
}

function dilatePixels(
  pixels: [number, number][],
  w: number,
  h: number,
  iterations: number,
): Set<string> {
  let current = new Set(pixels.map(([x, y]) => `${x},${y}`))
  for (let iter = 0; iter < iterations; iter++) {
    const next = new Set(current)
    for (const key of current) {
      const [x, y] = key.split(',').map(Number)
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nx = x + dx, ny = y + dy
        if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
          next.add(`${nx},${ny}`)
        }
      }
    }
    current = next
  }
  return current
}

export async function extractEyes(imageUrl: string): Promise<EyeExtractionResult> {
  // Load image into canvas
  const img = await loadImage(imageUrl)
  const w = img.width, h = img.height

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  const imageData = ctx.getImageData(0, 0, w, h)

  // Detect pupils
  const pupils = detectPupils(imageData)
  if (pupils.length === 0) {
    throw new Error('No pupils detected in this image')
  }

  // Create eyeless head: fill pupil areas with surrounding color
  const eyelessData = new ImageData(new Uint8ClampedArray(imageData.data), w, h)

  for (const pupil of pupils) {
    const pupilSet = new Set(pupil.pixels.map(([x, y]) => `${x},${y}`))
    const fillColor = sampleSurroundingColor(imageData, pupil.center[0], pupil.center[1], pupilSet)
    const dilated = dilatePixels(pupil.pixels, w, h, 2)

    for (const key of dilated) {
      const [x, y] = key.split(',').map(Number)
      const i = (y * w + x) * 4
      if (pupilSet.has(key)) {
        // Core pixel: solid fill
        eyelessData.data[i] = fillColor[0]
        eyelessData.data[i + 1] = fillColor[1]
        eyelessData.data[i + 2] = fillColor[2]
      } else {
        // Edge pixel: blend 70/30
        eyelessData.data[i] = Math.round(eyelessData.data[i] * 0.3 + fillColor[0] * 0.7)
        eyelessData.data[i + 1] = Math.round(eyelessData.data[i + 1] * 0.3 + fillColor[1] * 0.7)
        eyelessData.data[i + 2] = Math.round(eyelessData.data[i + 2] * 0.3 + fillColor[2] * 0.7)
      }
    }
  }

  // Render eyeless head
  ctx.putImageData(eyelessData, 0, 0)
  const eyelessDataUrl = canvas.toDataURL('image/png')

  // Extract each pupil as a separate transparent PNG
  const pupilResults = pupils.map((pupil, index) => {
    const pad = 8
    const bx = Math.max(0, pupil.bounds.x1 - pad)
    const by = Math.max(0, pupil.bounds.y1 - pad)
    const bx2 = Math.min(w - 1, pupil.bounds.x2 + pad)
    const by2 = Math.min(h - 1, pupil.bounds.y2 + pad)
    const pw = bx2 - bx + 1, ph = by2 - by + 1

    const pupilCanvas = document.createElement('canvas')
    pupilCanvas.width = pw
    pupilCanvas.height = ph
    const pCtx = pupilCanvas.getContext('2d')!

    // Draw the original image region
    pCtx.drawImage(img, bx, by, pw, ph, 0, 0, pw, ph)

    // Create alpha mask — only pupil pixels visible
    const pData = pCtx.getImageData(0, 0, pw, ph)
    const pupilSet = new Set(pupil.pixels.map(([x, y]) => `${x},${y}`))

    // First pass: set all alpha to 0
    for (let py = 0; py < ph; py++) {
      for (let px = 0; px < pw; px++) {
        const i = (py * pw + px) * 4
        const origX = px + bx, origY = py + by
        if (!pupilSet.has(`${origX},${origY}`)) {
          pData.data[i + 3] = 0
        }
      }
    }

    // Second pass: feather edges (check neighbors, add partial alpha)
    const feathered = new Uint8ClampedArray(pData.data)
    for (let py = 0; py < ph; py++) {
      for (let px = 0; px < pw; px++) {
        const i = (py * pw + px) * 4
        if (feathered[i + 3] === 0) {
          // Check if any neighbor is solid
          let hasSolidNeighbor = false
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nx = px + dx, ny = py + dy
            if (nx >= 0 && nx < pw && ny >= 0 && ny < ph) {
              const ni = (ny * pw + nx) * 4
              if (feathered[ni + 3] === 255) hasSolidNeighbor = true
            }
          }
          if (hasSolidNeighbor) {
            pData.data[i + 3] = 128 // semi-transparent edge
          }
        }
      }
    }

    pCtx.putImageData(pData, 0, 0)

    return {
      info: {
        index,
        centerX: pupil.center[0],
        centerY: pupil.center[1],
        bounds: { x: bx, y: by, w: pw, h: ph },
        size: pupil.size,
      },
      dataUrl: pupilCanvas.toDataURL('image/png'),
    }
  })

  return {
    eyelessDataUrl,
    pupils: pupilResults,
    originalWidth: w,
    originalHeight: h,
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}
