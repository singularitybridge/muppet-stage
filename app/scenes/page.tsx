'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import ReactCrop, { type Crop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import {
  ArrowLeft, ArrowRight, Camera, Check, Clock, Copy, Crosshair, Crop as CropIcon, Download, Eye, EyeOff, Film, FlipHorizontal2,
  Gamepad2, Image, Layers, Loader2, Lock, MessageSquare, Minus, Moon, Move, Music, Palette, Pencil, Pipette,
  Play, Plus, RotateCcw, RotateCw, Save, Scissors, Search, Sparkles, Sun, Trash2, Unlock, VolumeX, Wand2, X,
} from 'lucide-react'
import { BG_MODELS, type BgModel, type BgResult } from '@/lib/bg-removal'
import { imageToDataUrl } from '@/lib/region-clear'
import { EDIT_MODELS, PROMPT_PRESETS } from '@/lib/ai-edit-models'
import CanvasExpand from '@/components/CanvasExpand'
import {
  Dialog, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { SceneConfig, PartNode, ActiveStates } from '@/lib/scene-types'
import type { SceneAction } from '@/lib/use-scene-director'
import { DEFAULT_SCRIPT } from '@/lib/default-script'
import { flattenTree, getNodeEntries, findNodeByPath, updateNodeAtPath, patchPartAtPath, removeNodeAtPath, addNodeAtPath, getStatesForPath, getStateAssets } from '@/lib/scene-utils'

type Mode = 'assets' | 'compose'
type Tool = 'none' | 'bg-removal' | 'crop' | 'ai-edit' | 'magic-wand' | 'rotate' | 'color-fill' | 'mirror' | 'video-bg'

interface AiEditResult {
  model: string
  imageBytes?: string
  mimeType?: string
  error?: string
  time?: number
  loading?: boolean
}

const SCENE_SLUG = 'cat-stage'

// ─── Page ────────────────────────────────────────────────────────────────────

export default function ScenesPage() {
  const [config, setConfig] = useState<SceneConfig | null>(null)
  const [assets, setAssets] = useState<string[]>([])
  const [actorNodePaths, setActorNodePaths] = useState<Set<string>>(new Set())
  const [mode, setMode] = useState<Mode>('compose')
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [cacheBust, setCacheBust] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [previewAsset, setPreviewAsset] = useState<string | null>(null)
  const [rightTab, setRightTab] = useState<'inspector' | 'script'>('inspector')

  // Theme
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  useEffect(() => {
    const saved = localStorage.getItem('muppet-theme') as 'dark' | 'light' | null
    if (saved) setTheme(saved)
  }, [])
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('muppet-theme', theme)
  }, [theme])

  // Drag state
  const [dragging, setDragging] = useState<string | null>(null)
  const [draggingPivot, setDraggingPivot] = useState(false)
  const dragOffset = useRef({ x: 0, y: 0 })
  const canvasRef = useRef<HTMLDivElement>(null)

  // Tools state
  const [activeTool, setActiveTool] = useState<Tool>('none')

  // BG Removal state
  const [bgModels, setBgModels] = useState<BgModel[]>(() => {
    if (typeof window === 'undefined') return ['birefnet', 'bria-rmbg', 'rembg']
    try {
      const saved = localStorage.getItem('muppet-bg-models')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {}
    return ['birefnet', 'bria-rmbg', 'rembg']
  })
  const [bgResults, setBgResults] = useState<BgResult[]>([])
  const [bgRunning, setBgRunning] = useState(false)
  const [bgSelected, setBgSelected] = useState<number | null>(null)
  const [bgHovered, setBgHovered] = useState<number | null>(null)

  // AI Edit state
  const [aiEditPrompt, setAiEditPrompt] = useState('')
  const [aiEditModels, setAiEditModels] = useState<string[]>(() => {
    if (typeof window === 'undefined') return ['gemini-3-pro', 'nano-banana-pro']
    try {
      const saved = localStorage.getItem('muppet-ai-edit-models')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {}
    return ['gemini-3-pro', 'nano-banana-pro']
  })
  const [aiEditResults, setAiEditResults] = useState<AiEditResult[]>([])
  const [aiEditRunning, setAiEditRunning] = useState(false)
  const [aiEditSelected, setAiEditSelected] = useState<number | null>(null)
  const [aiEditHovered, setAiEditHovered] = useState<number | null>(null)
  const [aiEditError, setAiEditError] = useState<string | null>(null)
  const [aiEditExpand, setAiEditExpand] = useState({ top: 0, right: 0, bottom: 0, left: 0 })

  // Magic Wand state
  const [mwTolerance, setMwTolerance] = useState(30)
  const [mwResult, setMwResult] = useState<string | null>(null)

  // Rotate state
  const [rotateAngle, setRotateAngle] = useState(0)
  const [mirrorAxis, setMirrorAxis] = useState<'horizontal' | 'vertical' | null>(null)

  // Color fill state
  const [cfColor, setCfColor] = useState<string | null>(null)
  const [cfResult, setCfResult] = useState<string | null>(null)

  // Video BG removal state
  const [vbgRunning, setVbgRunning] = useState(false)
  const [vbgKeyColor, setVbgKeyColor] = useState('000000')
  const [vbgSimilarity, setVbgSimilarity] = useState(0.1)
  const [vbgBlend, setVbgBlend] = useState(0.1)
  const [vbgResult, setVbgResult] = useState<string | null>(null) // base64 webm
  const [vbgError, setVbgError] = useState<string | null>(null)

  // Crop state
  const [crop, setCrop] = useState<Crop>()
  const [croppedDataUrl, setCroppedDataUrl] = useState<string | null>(null)
  const cropImgRef = useRef<HTMLImageElement>(null)
  const previewImgRef = useRef<HTMLImageElement>(null)
  const previewContainerRef = useRef<HTMLDivElement>(null)
  const previewLockedSize = useRef<{ w: number; h: number } | null>(null)

  // State system (replaces head/mouth preview)
  const [activeStates, setActiveStates] = useState<ActiveStates>({})
  const [hoverState, setHoverState] = useState<{ ownerPath: string; group: string; state: string } | null>(null)

  // Editor camera state (for script action preview)
  const [editorCamera, setEditorCamera] = useState<{
    mode: 'fullFrame' | 'lookAt'
    target?: string
    zoom: number
    follow?: boolean
  }>({ mode: 'fullFrame', zoom: 1 })

  // Asset hover preview
  const [hoveredAsset, setHoveredAsset] = useState<string | null>(null)
  const [assetSearch, setAssetSearch] = useState('')

  // Dialog state (replaces window.prompt / window.confirm)
  const [dialogMode, setDialogMode] = useState<'rename' | 'duplicate' | 'delete' | 'save-as-new' | null>(null)
  const [dialogAsset, setDialogAsset] = useState<string>('')
  const [dialogInput, setDialogInput] = useState('')
  const [pendingSaveData, setPendingSaveData] = useState<string | null>(null) // base64 dataUrl for save-as-new

  // Load scene
  useEffect(() => {
    fetch(`/api/scenes/${SCENE_SLUG}`)
      .then(r => r.json())
      .then(data => {
        if (data.config) setConfig(data.config)
        if (data.assets) setAssets(data.assets)
        if (data.actorNodePaths) setActorNodePaths(new Set(data.actorNodePaths))
      })
  }, [])

  // Reset tools when switching assets
  useEffect(() => {
    setActiveTool('none')
    setBgResults([])
    setBgSelected(null)
    setBgHovered(null)
    setBgRunning(false)
    setCrop(undefined)
    setCroppedDataUrl(null)
    setAiEditResults([])
    setAiEditSelected(null)
    setAiEditHovered(null)
    setAiEditError(null)
    setMwResult(null)
    setRotateAngle(0)
    setMirrorAxis(null)
    // Unlock preview container size
    previewLockedSize.current = null
    if (previewContainerRef.current) {
      previewContainerRef.current.style.width = ''
      previewContainerRef.current.style.height = ''
    }
  }, [previewAsset])

  // Lock preview container size when AI edit results appear (so hovering doesn't resize)
  useEffect(() => {
    const hasResults = aiEditResults.some(r => r.imageBytes)
    const container = previewContainerRef.current
    if (!container) return
    if (hasResults && !previewLockedSize.current) {
      previewLockedSize.current = { w: container.offsetWidth, h: container.offsetHeight }
      container.style.width = container.offsetWidth + 'px'
      container.style.height = container.offsetHeight + 'px'
    } else if (!hasResults && previewLockedSize.current) {
      previewLockedSize.current = null
      container.style.width = ''
      container.style.height = ''
    }
  }, [aiEditResults])

  // Save scene
  async function handleSave() {
    if (!config) return
    setSaving(true)
    try {
      await fetch(`/api/scenes/${SCENE_SLUG}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      })
      setDirty(false)
    } catch (e) {
      console.error('Save failed:', e)
    } finally {
      setSaving(false)
    }
  }

  // Keep a stable ref to handleSave for the keyboard shortcut
  const handleSaveRef = useRef(handleSave)
  handleSaveRef.current = handleSave

  // Keyboard shortcuts (Escape, Ctrl+S)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (activeTool !== 'none') {
          setActiveTool('none')
          setCrop(undefined)
          setCroppedDataUrl(null)
          setBgResults([])
          setBgSelected(null)
          setBgHovered(null)
          setAiEditResults([])
          setAiEditSelected(null)
          setAiEditError(null)
          setMwResult(null)
          setRotateAngle(0)
          setMirrorAxis(null)
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        handleSaveRef.current()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeTool])

  // Update a part node
  const updatePart = useCallback((path: string, patch: Partial<PartNode>) => {
    setConfig(prev => prev ? { ...prev, nodes: patchPartAtPath(prev.nodes, path, patch) } : prev)
    setDirty(true)
  }, [])

  // Update pivot on a state override (for state-specific assets like pointing-up body)
  function updateStateOverridePivot(ownerPath: string, group: string, state: string, partId: string, pivot: [number, number]) {
    setConfig(prev => {
      if (!prev) return prev
      return {
        ...prev,
        nodes: updateNodeAtPath(prev.nodes, ownerPath, node => {
          if (!node.states?.[group]?.[state]?.[partId]) return node
          const updatedStates = { ...node.states }
          updatedStates[group] = { ...updatedStates[group] }
          updatedStates[group][state] = { ...updatedStates[group][state] }
          updatedStates[group][state][partId] = { ...updatedStates[group][state][partId], pivot }
          return { ...node, states: updatedStates }
        }),
      }
    })
    setDirty(true)
  }

  // Remove node
  function removeNode(path: string) {
    setConfig(prev => {
      if (!prev) return prev
      return { ...prev, nodes: removeNodeAtPath(prev.nodes, path) }
    })
    if (selectedPath === path) setSelectedPath(null)
    setDirty(true)
  }

  // Add asset as new layer
  // Fixed pixel-to-canvas scale (derived from head: 405px → 113 canvas units)
  const ASSET_SCALE = 0.28

  async function addAssetAsPart(asset: string) {
    if (!config) return
    const img = new window.Image()
    img.src = `/api/scenes/${SCENE_SLUG}/assets/${asset}${cacheBust ? `?v=${cacheBust}` : ''}`
    await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve() })

    const w = Math.round((img.naturalWidth || 150) * ASSET_SCALE)
    const h = Math.round((img.naturalHeight || 200) * ASSET_SCALE)
    const canvasW = config.canvas.width
    const canvasH = config.canvas.height

    const resolvedParts = flattenTree(config, activeStates, hoverState)
    const maxZ = Math.max(0, ...resolvedParts.map(p => p.z))
    const newPart: PartNode = {
      type: 'part',
      id: asset.replace(/\.[^.]+$/, ''),
      asset,
      x: Math.round((canvasW - w) / 2),
      y: Math.round((canvasH - h) / 2),
      width: w,
      height: h,
      z: maxZ + 1,
      visible: true,
      locked: false,
    }
    setConfig({ ...config, nodes: addNodeAtPath(config.nodes, '', newPart) })
    setDirty(true)
  }

  function openDuplicateDialog(asset: string) {
    const baseName = asset.replace(/\.[^.]+$/, '')
    const ext = asset.match(/\.[^.]+$/)?.[0] || '.png'
    setDialogAsset(asset)
    setDialogInput(`${baseName}-copy${ext}`)
    setDialogMode('duplicate')
  }

  function openDeleteDialog(asset: string) {
    setDialogAsset(asset)
    setDialogMode('delete')
  }

  function openRenameDialog(asset: string) {
    setDialogAsset(asset)
    setDialogInput(asset)
    setDialogMode('rename')
  }

  function openSaveAsNewDialog(dataUrl: string, suffix: string) {
    if (!previewAsset) return
    // Extract just the basename, apply suffix
    const fullBasename = previewAsset.includes('/')
      ? previewAsset.substring(previewAsset.lastIndexOf('/') + 1)
      : previewAsset
    const baseName = fullBasename.replace(/\.[^.]+$/, '')
    const defaultName = `${baseName}-${suffix}.png`
    setDialogAsset(previewAsset) // original path (for directory extraction)
    setDialogInput(defaultName)
    setPendingSaveData(dataUrl)
    setDialogMode('save-as-new')
  }

  async function handleDialogConfirm() {
    const mode = dialogMode
    const asset = dialogAsset
    const input = dialogInput.trim()
    setDialogMode(null)

    if (mode === 'duplicate') {
      if (!input) return
      const src = `/api/scenes/${SCENE_SLUG}/assets/${asset}${cacheBust ? `?v=${cacheBust}` : ''}`
      const dataUrl = await imageToDataUrl(src)
      await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: input, dataUrl }),
      })
      const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
      if (data.assets) setAssets(data.assets)
      setPreviewAsset(input)
      setCacheBust(Date.now())
    } else if (mode === 'delete') {
      await fetch(`/api/scenes/${SCENE_SLUG}/delete-asset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: asset }),
      })
      const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
      if (data.assets) setAssets(data.assets)
      if (previewAsset === asset) setPreviewAsset(null)
    } else if (mode === 'rename') {
      if (!input || input === asset) return
      const res = await fetch(`/api/scenes/${SCENE_SLUG}/rename-asset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldFilename: asset, newFilename: input }),
      })
      const result = await res.json()
      if (!res.ok) return
      const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
      if (data.config) setConfig(data.config)
      if (data.assets) setAssets(data.assets)
      setPreviewAsset(result.filename)
      setCacheBust(Date.now())
    } else if (mode === 'save-as-new') {
      if (!input || !pendingSaveData) return
      // input is just the filename; build the full path in the same directory as the original asset
      const dir = asset.includes('/') ? asset.substring(0, asset.lastIndexOf('/')) : ''
      const savePath = dir ? `${dir}/${input}` : input
      await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: savePath, dataUrl: pendingSaveData }),
      })
      const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
      if (data.assets) setAssets(data.assets)
      setPreviewAsset(savePath)
      setCacheBust(Date.now())
      setPendingSaveData(null)
      setActiveTool('none')
    }
  }

  // Canvas drag handlers
  function handleCanvasMouseDown(path: string, e: React.MouseEvent) {
    if (!config) return
    const node = findNodeByPath(config.nodes, path)
    if (!node || node.type !== 'part' || node.locked) return
    e.preventDefault()
    setSelectedPath(path)

    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const scale = rect.width / (config?.canvas.width ?? 960)

    // Alt+click: set pivot at click position within part
    if (e.altKey) {
      const clickX = (e.clientX - rect.left) / scale
      const clickY = (e.clientY - rect.top) / scale
      const px = Math.max(0, Math.min(1, (clickX - node.x) / node.width))
      const py = Math.max(0, Math.min(1, (clickY - node.y) / node.height))
      updatePart(path, { pivot: [Math.round(px * 1000) / 1000, Math.round(py * 1000) / 1000] })
      return
    }

    setDragging(path)
    dragOffset.current = {
      x: (e.clientX - rect.left) / scale - node.x,
      y: (e.clientY - rect.top) / scale - node.y,
    }
  }

  // Pivot drag handler
  function handlePivotMouseDown(path: string, e: React.MouseEvent) {
    e.stopPropagation()
    e.preventDefault()
    setDraggingPivot(true)
    setDragging(path)
  }

  useEffect(() => {
    if (!dragging || !config) return

    function handleMove(e: MouseEvent) {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect) return
      const scale = rect.width / (config?.canvas.width ?? 960)
      const node = config ? findNodeByPath(config.nodes, dragging!) : undefined
      if (!node || node.type !== 'part') return

      if (draggingPivot) {
        const clickX = (e.clientX - rect.left) / scale
        const clickY = (e.clientY - rect.top) / scale
        const px = Math.max(0, Math.min(1, (clickX - node.x) / node.width))
        const py = Math.max(0, Math.min(1, (clickY - node.y) / node.height))
        updatePart(dragging!, { pivot: [Math.round(px * 1000) / 1000, Math.round(py * 1000) / 1000] })
      } else {
        const x = Math.round((e.clientX - rect.left) / scale - dragOffset.current.x)
        const y = Math.round((e.clientY - rect.top) / scale - dragOffset.current.y)
        updatePart(dragging!, { x, y })
      }
    }

    function handleUp() {
      setDragging(null)
      setDraggingPivot(false)
    }

    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
  }, [dragging, draggingPivot, config, updatePart])

  // Move part z-order
  function movePartZ(path: string, dir: 1 | -1) {
    if (!config) return
    const parts = flattenTree(config, activeStates, hoverState)
    const sorted = [...parts].sort((a, b) => a.z - b.z)
    const idx = sorted.findIndex(p => p.path === path)
    if (idx < 0) return
    const swapIdx = idx + dir
    if (swapIdx < 0 || swapIdx >= sorted.length) return
    const tmpZ = sorted[idx].z
    const otherZ = sorted[swapIdx].z
    let nodes = patchPartAtPath(config.nodes, path, { z: otherZ })
    nodes = patchPartAtPath(nodes, sorted[swapIdx].path, { z: tmpZ })
    setConfig({ ...config, nodes })
    setDirty(true)
  }

  // ── BG Removal ──────────────────────────────────────────────────────────────

  async function runBgRemoval() {
    if (!previewAsset || bgModels.length === 0) return
    setBgRunning(true)
    setBgResults([])
    setBgSelected(null)
    setBgHovered(null)

    // Load original image as data URL
    const imgRes = await fetch(`/api/scenes/${SCENE_SLUG}/assets/${previewAsset}`)
    const blob = await imgRes.blob()
    const dataUrl = await new Promise<string>(resolve => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result as string)
      reader.readAsDataURL(blob)
    })

    try {
      const res = await fetch('/api/remove-background', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ models: bgModels, imageDataUrl: dataUrl }),
      })

      const reader = res.body?.getReader()
      if (!reader) return
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        const lines = buffer.split('\n\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const event = JSON.parse(line.slice(6))
            if (event.type === 'result' && event.result) {
              setBgResults(prev => [...prev, event.result])
            }
          } catch {}
        }
      }
    } catch (e) {
      console.error('BG removal failed:', e)
    } finally {
      setBgRunning(false)
    }
  }

  async function saveBgResult(asNew: boolean) {
    if (bgSelected === null || !previewAsset) return
    const result = bgResults[bgSelected]
    if (!result?.imageBytes) return
    const dataUrl = `data:image/png;base64,${result.imageBytes}`

    if (asNew) {
      openSaveAsNewDialog(dataUrl, 'nobg')
      return
    }

    const res = await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: previewAsset, dataUrl }),
    })
    if (!res.ok) {
      console.error('[saveBgResult] save failed:', await res.text())
      return
    }

    const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
    if (data.assets) setAssets(data.assets)
    setCacheBust(Date.now())
    setActiveTool('none')
    setBgResults([])
    setBgSelected(null)
    setBgHovered(null)
  }

  // ── AI Edit ────────────────────────────────────────────────────────────────

  async function runAiEdit() {
    if (!previewAsset || !aiEditPrompt.trim() || aiEditModels.length === 0) return
    setAiEditRunning(true)
    setAiEditError(null)
    setAiEditSelected(null)
    setAiEditHovered(null)

    // Show loading placeholders
    setAiEditResults(aiEditModels.map(m => ({ model: m, loading: true })))

    try {
      const src = `/api/scenes/${SCENE_SLUG}/assets/${previewAsset}${cacheBust ? `?v=${cacheBust}` : ''}`
      const imgDataUrl = await imageToDataUrl(src)

      const hasExpand = aiEditExpand.top + aiEditExpand.right + aiEditExpand.bottom + aiEditExpand.left > 0
      const res = await fetch('/api/ai-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          models: aiEditModels,
          imageDataUrl: imgDataUrl,
          editPrompt: aiEditPrompt,
          ...(hasExpand && { expand: aiEditExpand }),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'AI edit failed')
      setAiEditResults(data.results)
    } catch (err: any) {
      setAiEditError(err?.message || 'AI edit failed')
      setAiEditResults([])
    } finally {
      setAiEditRunning(false)
    }
  }

  async function saveAiEdit(asNew: boolean) {
    if (aiEditSelected === null || !previewAsset) return
    const result = aiEditResults[aiEditSelected]
    if (!result?.imageBytes) return
    const dataUrl = `data:image/png;base64,${result.imageBytes}`

    if (asNew) {
      openSaveAsNewDialog(dataUrl, 'edited')
      return
    }

    await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: previewAsset, dataUrl }),
    })

    const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
    if (data.assets) setAssets(data.assets)
    setCacheBust(Date.now())
    setActiveTool('none')
    setAiEditResults([])
    setAiEditSelected(null)
  }

  // ── Magic Wand (click color → make transparent) ───────────────────────────

  async function mwFloodFill(clickX: number, clickY: number) {
    // Load current image (previous result or original asset)
    const src = mwResult || (() => {
      if (!previewAsset) return ''
      return `/api/scenes/${SCENE_SLUG}/assets/${previewAsset}${cacheBust ? `?v=${cacheBust}` : ''}`
    })()
    if (!src) return

    const imgDataUrl = src.startsWith('data:') ? src : await imageToDataUrl(src)

    const img = new window.Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = reject
      img.src = imgDataUrl
    })

    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const { data, width, height } = imgData

    // Clamp click to image bounds
    const cx = Math.max(0, Math.min(width - 1, clickX))
    const cy = Math.max(0, Math.min(height - 1, clickY))

    // Get target color at click
    const idx = (cy * width + cx) * 4
    const tR = data[idx], tG = data[idx + 1], tB = data[idx + 2], tA = data[idx + 3]

    // Skip if clicking on already-transparent pixel
    if (tA < 10) return

    // Flood fill: find all connected pixels within tolerance
    const visited = new Uint8Array(width * height)
    const startPos = cx + cy * width
    const stack = [startPos]
    visited[startPos] = 1

    while (stack.length > 0) {
      const pos = stack.pop()!
      const px = pos % width
      const py = Math.floor(pos / width)
      const pi = pos * 4

      // Skip already-transparent pixels
      if (data[pi + 3] < 10) continue

      const dr = Math.abs(data[pi] - tR)
      const dg = Math.abs(data[pi + 1] - tG)
      const db = Math.abs(data[pi + 2] - tB)

      if (dr + dg + db <= mwTolerance * 3) {
        data[pi + 3] = 0

        const neighbors = [
          px > 0 ? pos - 1 : -1,
          px < width - 1 ? pos + 1 : -1,
          py > 0 ? pos - width : -1,
          py < height - 1 ? pos + width : -1,
        ]
        for (const n of neighbors) {
          if (n >= 0 && !visited[n]) {
            visited[n] = 1
            stack.push(n)
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0)
    setMwResult(canvas.toDataURL('image/png'))
  }

  async function saveMagicWand(asNew: boolean) {
    if (!mwResult || !previewAsset) return

    if (asNew) {
      openSaveAsNewDialog(mwResult, 'wand')
      return
    }

    await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: previewAsset, dataUrl: mwResult }),
    })

    const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
    if (data.assets) setAssets(data.assets)
    setCacheBust(Date.now())
    setMwResult(null)
    setActiveTool('none')
  }

  // ── Rotate ────────────────────────────────────────────────────────────────

  async function applyRotate() {
    if (!previewAsset || rotateAngle === 0) return
    const src = `/api/scenes/${SCENE_SLUG}/assets/${previewAsset}${cacheBust ? `?v=${cacheBust}` : ''}`
    const imgDataUrl = await imageToDataUrl(src)

    const img = new window.Image()
    await new Promise<void>((resolve) => { img.onload = () => resolve(); img.src = imgDataUrl })

    const rad = (rotateAngle * Math.PI) / 180
    const sin = Math.abs(Math.sin(rad)), cos = Math.abs(Math.cos(rad))
    const newW = Math.round(img.width * cos + img.height * sin)
    const newH = Math.round(img.width * sin + img.height * cos)

    const canvas = document.createElement('canvas')
    canvas.width = newW
    canvas.height = newH
    const ctx = canvas.getContext('2d')!
    ctx.translate(newW / 2, newH / 2)
    ctx.rotate(rad)
    ctx.drawImage(img, -img.width / 2, -img.height / 2)

    return canvas.toDataURL('image/png')
  }

  async function saveRotate(asNew: boolean) {
    const dataUrl = await applyRotate()
    if (!dataUrl || !previewAsset) return

    if (asNew) {
      openSaveAsNewDialog(dataUrl, 'rotated')
      return
    }

    await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: previewAsset, dataUrl }),
    })

    const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
    if (data.assets) setAssets(data.assets)
    setCacheBust(Date.now())
    setRotateAngle(0)
    setActiveTool('none')
  }

  // ── Mirror ──────────────────────────────────────────────────────────────

  async function applyMirror() {
    if (!previewAsset || !mirrorAxis) return
    const src = `/api/scenes/${SCENE_SLUG}/assets/${previewAsset}${cacheBust ? `?v=${cacheBust}` : ''}`
    const imgDataUrl = await imageToDataUrl(src)

    const img = new window.Image()
    await new Promise<void>((resolve) => { img.onload = () => resolve(); img.src = imgDataUrl })

    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')!

    if (mirrorAxis === 'horizontal') {
      ctx.translate(img.width, 0)
      ctx.scale(-1, 1)
    } else {
      ctx.translate(0, img.height)
      ctx.scale(1, -1)
    }
    ctx.drawImage(img, 0, 0)

    return canvas.toDataURL('image/png')
  }

  async function saveMirror(asNew: boolean) {
    const dataUrl = await applyMirror()
    if (!dataUrl || !previewAsset) return

    if (asNew) {
      openSaveAsNewDialog(dataUrl, 'mirrored')
      return
    }

    await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: previewAsset, dataUrl }),
    })

    const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
    if (data.assets) setAssets(data.assets)
    setCacheBust(Date.now())
    setMirrorAxis(null)
    setActiveTool('none')
  }

  // ── Color Fill (sample + fill preserving alpha) ──────────────────────────

  async function cfSampleAndFill(clickX: number, clickY: number) {
    const src = cfResult || (() => {
      if (!previewAsset) return ''
      return `/api/scenes/${SCENE_SLUG}/assets/${previewAsset}${cacheBust ? `?v=${cacheBust}` : ''}`
    })()
    if (!src) return

    const imgDataUrl = src.startsWith('data:') ? src : await imageToDataUrl(src)
    const img = new window.Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = reject
      img.src = imgDataUrl
    })

    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const { data, width, height } = imgData

    const cx = Math.max(0, Math.min(width - 1, clickX))
    const cy = Math.max(0, Math.min(height - 1, clickY))
    const idx = (cy * width + cx) * 4
    const sR = data[idx], sG = data[idx + 1], sB = data[idx + 2]

    // Fill all non-transparent pixels with the sampled color, preserving alpha
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 0) {
        data[i] = sR
        data[i + 1] = sG
        data[i + 2] = sB
        // alpha stays as-is
      }
    }

    ctx.putImageData(imgData, 0, 0)
    const hex = `#${sR.toString(16).padStart(2, '0')}${sG.toString(16).padStart(2, '0')}${sB.toString(16).padStart(2, '0')}`
    setCfColor(hex)
    setCfResult(canvas.toDataURL('image/png'))
  }

  async function saveColorFill(asNew: boolean) {
    if (!cfResult || !previewAsset) return

    if (asNew) {
      openSaveAsNewDialog(cfResult, 'filled')
      return
    }

    await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: previewAsset, dataUrl: cfResult }),
    })

    const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
    if (data.assets) setAssets(data.assets)
    setCacheBust(Date.now())
    setCfColor(null)
    setCfResult(null)
    setActiveTool('none')
  }

  // ── Video BG Removal ──────────────────────────────────────────────────────

  async function runVideoBgRemoval() {
    if (!previewAsset || vbgRunning) return
    setVbgRunning(true)
    setVbgResult(null)
    setVbgError(null)

    try {
      // Fetch the video as base64
      const res = await fetch(`${assetBase}/${previewAsset}`)
      const blob = await res.blob()
      const arrayBuf = await blob.arrayBuffer()
      const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuf)))
      const mimeType = blob.type || 'video/mp4'

      const apiRes = await fetch('/api/video-bg-remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoBase64: base64,
          mimeType,
          keyColor: vbgKeyColor,
          similarity: vbgSimilarity,
          blend: vbgBlend,
        }),
      })
      const data = await apiRes.json()
      if (data.error) throw new Error(data.error)
      setVbgResult(data.videoBase64)
    } catch (err: any) {
      setVbgError(err.message || 'Video BG removal failed')
    } finally {
      setVbgRunning(false)
    }
  }

  async function saveVideoBgResult(asNew: boolean) {
    if (!vbgResult || !previewAsset) return
    const dataUrl = `data:video/webm;base64,${vbgResult}`
    const newFilename = previewAsset.replace(/\.[^.]+$/, '.webm')

    if (asNew) {
      openSaveAsNewDialog(dataUrl, 'alpha')
      return
    }

    await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: newFilename, dataUrl }),
    })

    const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
    if (data.assets) setAssets(data.assets)
    setCacheBust(Date.now())
    setVbgResult(null)
    setActiveTool('none')
  }

  // ── Crop ────────────────────────────────────────────────────────────────────

  const cropMetaRef = useRef<{ origW: number; origH: number; pixelX: number; pixelY: number; pixelW: number; pixelH: number } | null>(null)

  function applyCrop() {
    const img = cropImgRef.current
    if (!img || !crop || !crop.width || !crop.height) return

    const canvas = document.createElement('canvas')
    const scaleX = img.naturalWidth / img.width
    const scaleY = img.naturalHeight / img.height
    const pixelX = crop.x * scaleX
    const pixelY = crop.y * scaleY
    const pixelW = crop.width * scaleX
    const pixelH = crop.height * scaleY
    canvas.width = pixelW
    canvas.height = pixelH
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, pixelX, pixelY, pixelW, pixelH, 0, 0, pixelW, pixelH)
    setCroppedDataUrl(canvas.toDataURL('image/png'))
    cropMetaRef.current = { origW: img.naturalWidth, origH: img.naturalHeight, pixelX, pixelY, pixelW, pixelH }
  }

  async function saveCrop(asNew: boolean) {
    if (!croppedDataUrl || !previewAsset) return

    if (asNew) {
      openSaveAsNewDialog(croppedDataUrl, 'cropped')
      return
    }

    await fetch(`/api/scenes/${SCENE_SLUG}/save-asset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: previewAsset, dataUrl: croppedDataUrl }),
    })

    // Update part dimensions to match crop (prevent stretching)
    if (config && cropMetaRef.current) {
      const meta = cropMetaRef.current
      const match = getPartForAsset(previewAsset)
      if (match) {
        const ratioX = meta.pixelX / meta.origW
        const ratioY = meta.pixelY / meta.origH
        const ratioW = meta.pixelW / meta.origW
        const ratioH = meta.pixelH / meta.origH
        updatePart(match.path, {
          x: Math.round(match.part.x + match.part.width * ratioX),
          y: Math.round(match.part.y + match.part.height * ratioY),
          width: Math.round(match.part.width * ratioW),
          height: Math.round(match.part.height * ratioH),
        })
      }
    }

    const data = await fetch(`/api/scenes/${SCENE_SLUG}`).then(r => r.json())
    if (data.assets) setAssets(data.assets)
    setCacheBust(Date.now())
    setActiveTool('none')
    setCrop(undefined)
    setCroppedDataUrl(null)
    cropMetaRef.current = null
  }

  // ── Preview image source ───────────────────────────────────────────────────

  function getPreviewSrc(): string {
    if (!previewAsset) return ''
    // BG removal: hover or selected result replaces main preview
    const bgIdx = bgHovered ?? bgSelected
    if (bgIdx !== null && bgResults[bgIdx]?.imageBytes) {
      return `data:image/png;base64,${bgResults[bgIdx].imageBytes}`
    }
    // AI Edit: hover or selected result replaces main preview
    const aeIdx = aiEditHovered ?? aiEditSelected
    if (aeIdx !== null && aiEditResults[aeIdx]?.imageBytes) {
      return `data:image/png;base64,${aiEditResults[aeIdx].imageBytes}`
    }
    // Magic Wand: show result
    if (mwResult) return mwResult
    // Color fill: show result
    if (cfResult) return cfResult
    // Crop: show cropped result
    if (croppedDataUrl) return croppedDataUrl
    // Asset hover preview (only when no tool is active)
    const displayAsset = (activeTool === 'none' && hoveredAsset) || previewAsset
    return `${assetBase}/${displayAsset}${cacheBust ? `?v=${cacheBust}` : ''}`
  }

  // ── Script action execution ─────────────────────────────────────────────────

  const ZOOM_PRESETS: Record<string, number> = { wide: 1.3, medium: 1.8, close: 2.5 }

  function handleExecuteAction(action: SceneAction) {
    switch (action.type) {
      case 'setState': {
        setActiveStates(prev => {
          const copy = { ...prev }
          if (!copy[action.target]) copy[action.target] = {}
          copy[action.target] = { ...copy[action.target], [action.group]: action.value }
          return copy
        })
        break
      }
      case 'camera': {
        if (action.mode === 'fullFrame') {
          setEditorCamera({ mode: 'fullFrame', zoom: 1 })
        } else {
          const zoom = typeof action.zoom === 'string'
            ? (ZOOM_PRESETS[action.zoom] || 1)
            : (action.zoom || 1)
          setEditorCamera({ mode: 'lookAt', target: action.target, zoom, follow: action.follow })
        }
        break
      }
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  if (!config) {
    return (
      <div className="min-h-screen flex items-center justify-center text-white/60">
        Loading scene...
      </div>
    )
  }

  const resolvedParts = config ? flattenTree(config, activeStates, hoverState) : []
  const selectedNode = selectedPath ? findNodeByPath(config.nodes, selectedPath) : undefined
  const selectedPartData = selectedNode?.type === 'part' ? selectedNode : undefined
  const assetBase = `/api/scenes/${SCENE_SLUG}/assets`

  // Extract just the filename from a scene-relative asset path
  function assetDisplayName(asset: string): string {
    return asset.split('/').pop() || asset
  }

  function ensureExtension(name: string, originalPath: string): string {
    const ext = originalPath.match(/\.[^.]+$/)?.[0] || '.png'
    if (name.match(/\.[^.]+$/)) return name
    return name + ext
  }

  // Find which part node owns a given asset (checks base asset + state overrides)
  function getPartForAsset(asset: string): { part: PartNode; path: string; stateInfo?: { ownerPath: string; group: string; state: string; partId: string } } | undefined {
    if (!config) return undefined
    const entries = getNodeEntries(config.nodes)
    // Direct base asset match
    for (const { node, path } of entries) {
      if (node.type === 'part' && node.asset === asset) return { part: node, path }
    }
    // Check state override assets on all nodes
    for (const { node, path } of entries) {
      if (!node.states) continue
      for (const [groupName, group] of Object.entries(node.states)) {
        for (const [stateName, overrides] of Object.entries(group)) {
          for (const [partId, override] of Object.entries(overrides)) {
            if (override.asset === asset) {
              // Find the target part node
              const partPath = path ? `${path}.${partId}` : partId
              const partNode = findNodeByPath(config.nodes, partPath)
              if (partNode?.type === 'part') {
                return { part: partNode, path: partPath, stateInfo: { ownerPath: path, group: groupName, state: stateName, partId } }
              }
            }
          }
        }
      }
    }
    return undefined
  }
  const showToolsPanel = mode === 'assets' && previewAsset
  const showCheckerboard = ((bgHovered !== null || bgSelected !== null) && bgResults.some(r => r.imageBytes)) || mwResult !== null || cfResult !== null

  return (
    <div className="h-screen bg-stage-bg flex flex-col overflow-hidden">
      {/* ── Top bar ── */}
      <div className="h-12 border-b border-white/[0.10] flex items-center px-4 gap-3 shrink-0">
        <a href="/" className="text-white/45 hover:text-white/60 transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </a>
        <div className="w-px h-5 bg-white/10" />
        <h1 className="text-sm font-semibold text-white/70 flex items-center gap-2">
          <Layers className="w-4 h-4" />
          {config.name}
        </h1>
        <span className="text-[10px] text-white/50 bg-white/10 px-1.5 py-0.5 rounded">
          {config.canvas.width}x{config.canvas.height}
        </span>

        <div className="ml-auto flex items-center gap-3">
          {dirty && <span className="text-[10px] text-amber-400/80">unsaved</span>}
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="text-white/45 hover:text-white/70 transition-colors"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !dirty}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                       bg-white/10 text-white/70 border border-white/[0.08]
                       hover:bg-white/[0.15] transition-colors
                       disabled:opacity-30 disabled:cursor-default"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* ── Sidebar ── */}
        <div className="w-72 border-r border-white/[0.10] flex flex-col shrink-0">
          {/* Mode tabs */}
          <div className="flex border-b border-white/[0.10]">
            <button
              onClick={() => { setMode('compose'); setPreviewAsset(null) }}
              className={`flex-1 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors
                ${mode === 'compose' ? 'text-white/80 bg-white/[0.04]' : 'text-white/45 hover:text-white/65'}`}
            >
              <Layers className="w-3.5 h-3.5" />
              Composition
            </button>
            <button
              onClick={() => setMode('assets')}
              className={`flex-1 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors
                ${mode === 'assets' ? 'text-white/80 bg-white/[0.04]' : 'text-white/45 hover:text-white/65'}`}
            >
              <Image className="w-3.5 h-3.5" />
              Assets ({assets.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {mode === 'compose' ? (
              /* ── Tree view ── */
              <div className="p-2 flex flex-col gap-1">
                {getNodeEntries(config.nodes).map(({ node, path, depth }) => {
                  const isGroup = node.type === 'group'
                  const isPart = node.type === 'part'
                  const isActor = isGroup && actorNodePaths.has(path)
                  const isSelected = selectedPath === path
                  return (
                    <div
                      key={path}
                      onClick={() => setSelectedPath(path)}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs cursor-pointer transition-colors
                        ${isSelected ? 'bg-white/[0.08] text-white/80' : 'text-white/40 hover:bg-white/[0.04] hover:text-white/60'}`}
                      style={{ paddingLeft: `${8 + depth * 16}px` }}
                    >
                      {isGroup ? (
                        isActor
                          ? <Gamepad2 className="w-3.5 h-3.5 text-blue-400/70 shrink-0" />
                          : <Layers className="w-3 h-3 text-white/45 shrink-0" />
                      ) : (
                        <div className="w-8 h-8 rounded bg-white/[0.04] overflow-hidden shrink-0 flex items-center justify-center">
                          {isPart && node.visible && (
                            <img src={`${assetBase}/${(node as PartNode).asset}`} alt="" className="w-full h-full object-contain" />
                          )}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="truncate font-medium">{node.id}</div>
                        {isGroup && <div className="text-[10px] text-white/40">{isActor ? 'actor' : 'group'}</div>}
                      </div>
                      {isPart && (
                        <>
                          <button onClick={(e) => { e.stopPropagation(); updatePart(path, { visible: !(node as PartNode).visible }) }} className="text-white/40 hover:text-white/60 transition-colors">
                            {node.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); updatePart(path, { locked: !node.locked }) }} className="text-white/40 hover:text-white/60 transition-colors">
                            {node.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          </button>
                        </>
                      )}
                      {isGroup && (
                        <button onClick={(e) => {
                          e.stopPropagation()
                          setConfig(prev => prev ? { ...prev, nodes: updateNodeAtPath(prev.nodes, path, n => ({ ...n, visible: !n.visible })) } : prev)
                          setDirty(true)
                        }} className="text-white/40 hover:text-white/60 transition-colors">
                          {node.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                      )}
                    </div>
                  )
                })}
                {/* Camera (virtual scene object) */}
                <div
                  onClick={() => {
                    setSelectedPath(null)
                    setRightTab('script')
                  }}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs cursor-pointer transition-colors
                    ${editorCamera.mode === 'lookAt'
                      ? 'bg-purple-500/10 text-purple-300/80'
                      : 'text-white/40 hover:bg-white/[0.04] hover:text-white/60'}`}
                  style={{ paddingLeft: '8px' }}
                >
                  <Camera className="w-3.5 h-3.5 text-purple-400/70 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="truncate font-medium">camera</div>
                    <div className="text-[10px] text-white/40">
                      {editorCamera.mode === 'fullFrame'
                        ? 'full frame'
                        : `${editorCamera.target} ${editorCamera.zoom.toFixed(1)}x`}
                    </div>
                  </div>
                  {editorCamera.mode === 'lookAt' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); setEditorCamera({ mode: 'fullFrame', zoom: 1 }) }}
                      className="text-purple-300/50 hover:text-purple-300 transition-colors"
                      title="Reset to full frame"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* ── Assets grid ── */
              <div className="flex flex-col">
                {/* Search */}
                <div className="p-2 pb-0">
                  <div className="relative">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-white/45 pointer-events-none" />
                    <input
                      value={assetSearch}
                      onChange={e => setAssetSearch(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Escape') { setAssetSearch(''); (e.target as HTMLInputElement).blur() } }}
                      placeholder="Search assets…"
                      className="w-full rounded-md border border-white/[0.08] bg-white/[0.06] pl-7 pr-7 py-1.5 text-[11px] text-white/70 placeholder:text-white/45 outline-none focus:border-white/15"
                    />
                    {assetSearch && (
                      <button
                        onClick={() => setAssetSearch('')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white/65"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              <div className="p-2 grid grid-cols-2 gap-2">
                {assets.filter(a => !assetSearch || assetDisplayName(a).toLowerCase().includes(assetSearch.toLowerCase())).map(asset => {
                  const inScene = resolvedParts.some(p => p.asset === asset)
                  const isPreview = previewAsset === asset
                  return (
                    <div key={asset} className="group relative">
                      <div
                        className={`aspect-square rounded-lg bg-white/[0.06] border overflow-hidden
                                    transition-colors cursor-pointer
                                    ${isPreview ? 'border-blue-400/40' : 'border-white/[0.10] hover:border-white/[0.18]'}`}
                        onClick={() => setPreviewAsset(asset)}
                        onMouseEnter={() => previewAsset && setHoveredAsset(asset)}
                        onMouseLeave={() => setHoveredAsset(null)}
                      >
                        {/\.(mp4|webm|mov)$/i.test(asset) ? (
                          <video
                            src={`${assetBase}/${asset}${cacheBust ? `?v=${cacheBust}` : ''}`}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="w-full h-full object-contain p-1"
                          />
                        ) : (
                          <img src={`${assetBase}/${asset}${cacheBust ? `?v=${cacheBust}` : ''}`} alt={asset} className="w-full h-full object-contain p-1" />
                        )}
                      </div>
                      <div className="mt-1 text-[10px] text-white/60 truncate px-0.5">{assetDisplayName(asset)}</div>
                      {inScene && (
                        <div className="absolute top-1 right-1 text-[8px] bg-green-500/20 text-green-400/70 px-1 py-0.5 rounded">
                          in scene
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              </div>
            )}
          </div>

          {/* ── Asset info panel ── */}
          {mode === 'assets' && previewAsset && (
            <div className="border-t border-white/[0.10] p-3 space-y-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <div className="text-xs font-semibold text-white/60 truncate flex-1">{previewAsset ? assetDisplayName(previewAsset) : ''}</div>
                <button
                  onClick={() => openRenameDialog(previewAsset)}
                  title="Rename"
                  className="text-white/45 hover:text-white/60 transition-colors shrink-0"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              </div>
              <div className="text-[10px] text-white/45">
                {resolvedParts.some(p => p.asset === previewAsset) ? 'Already in scene' : 'Not in scene'}
              </div>
              <div className="flex gap-2">
                {!resolvedParts.some(p => p.asset === previewAsset) && (
                  <button
                    onClick={() => addAssetAsPart(previewAsset)}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                               bg-white/10 text-white/70 border border-white/[0.08]
                               hover:bg-white/[0.15] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add to scene
                  </button>
                )}
                <button
                  onClick={() => openDuplicateDialog(previewAsset)}
                  title="Duplicate"
                  className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                             bg-white/[0.04] text-white/60 border border-white/[0.08]
                             hover:bg-white/[0.08] hover:text-white/70 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <a
                  href={`${assetBase}/${previewAsset}`}
                  download={previewAsset ? ensureExtension(assetDisplayName(previewAsset), previewAsset) : ''}
                  title="Download"
                  className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                             bg-white/[0.04] text-white/60 border border-white/[0.08]
                             hover:bg-white/[0.08] hover:text-white/70 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={() => openDeleteDialog(previewAsset)}
                  title="Delete"
                  className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                             bg-white/[0.04] text-red-400/70 border border-white/[0.08]
                             hover:bg-red-500/10 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ── Selected part props ── */}
          {mode === 'compose' && selectedPath && selectedPartData && (
            <div className="border-t border-white/[0.10] p-3 space-y-3">
              <div className="text-xs font-semibold text-white/60 flex items-center justify-between">
                {selectedPartData.id}
                <button
                  onClick={() => removeNode(selectedPath)}
                  className="text-yellow-400/70 hover:text-red-400/80 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <PropInput label="X" value={selectedPartData.x} onChange={v => updatePart(selectedPath, { x: v })} />
                <PropInput label="Y" value={selectedPartData.y} onChange={v => updatePart(selectedPath, { y: v })} />
                <PropInput label="W" value={selectedPartData.width} onChange={v => updatePart(selectedPath, { width: v })} />
                <PropInput label="H" value={selectedPartData.height} onChange={v => updatePart(selectedPath, { height: v })} />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-white/45">Z-order</span>
                <button
                  onClick={() => movePartZ(selectedPath, -1)}
                  className="w-6 h-6 flex items-center justify-center rounded bg-white/[0.04] text-white/45 hover:text-white/60 transition-colors"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-xs text-white/50 w-6 text-center">{selectedPartData.z}</span>
                <button
                  onClick={() => movePartZ(selectedPath, 1)}
                  className="w-6 h-6 flex items-center justify-center rounded bg-white/[0.04] text-white/45 hover:text-white/60 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              {/* Pivot point */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-white/45 flex items-center gap-1">
                    <Crosshair className="w-3 h-3" />
                    Pivot
                  </span>
                  {selectedPartData.pivot ? (
                    <button
                      onClick={() => updatePart(selectedPath, { pivot: undefined })}
                      className="text-[10px] text-yellow-400/70 hover:text-red-400/80 transition-colors"
                    >
                      Clear
                    </button>
                  ) : (
                    <button
                      onClick={() => updatePart(selectedPath, { pivot: [0.5, 0.5] })}
                      className="text-[10px] text-blue-300/70 hover:text-blue-300/80 transition-colors"
                    >
                      Set pivot
                    </button>
                  )}
                </div>
                {selectedPartData.pivot ? (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-white/45 w-3">X</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="1"
                          value={selectedPartData.pivot[0]}
                          onChange={e => {
                            const v = Math.max(0, Math.min(1, parseFloat(e.target.value) || 0))
                            updatePart(selectedPath, { pivot: [v, selectedPartData.pivot![1]] })
                          }}
                          className="flex-1 bg-white/[0.04] border border-white/[0.08] rounded px-2 py-1 text-xs text-white/60
                                     outline-none focus:border-white/20 w-full"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-white/45 w-3">Y</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="1"
                          value={selectedPartData.pivot[1]}
                          onChange={e => {
                            const v = Math.max(0, Math.min(1, parseFloat(e.target.value) || 0))
                            updatePart(selectedPath, { pivot: [selectedPartData.pivot![0], v] })
                          }}
                          className="flex-1 bg-white/[0.04] border border-white/[0.08] rounded px-2 py-1 text-xs text-white/60
                                     outline-none focus:border-white/20 w-full"
                        />
                      </div>
                    </div>
                    <p className="text-[9px] text-white/40">Alt+click part or drag the crosshair</p>
                  </div>
                ) : (
                  <p className="text-[9px] text-white/40">No pivot set — click "Set pivot" or Alt+click on part</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Center: Canvas / Preview area ── */}
        <div className="flex-1 flex items-center justify-center p-6 overflow-auto bg-[#0a0912]">
          {mode === 'assets' && previewAsset ? (
            /* ── Asset preview ── */
            <div className="flex flex-col items-center gap-4 w-full h-full justify-center">
              <div
                className="relative rounded-lg shadow-2xl bg-neutral-900 border border-white/[0.10] flex items-center justify-center"
                style={{
                  ...(showCheckerboard ? {
                    backgroundImage: 'repeating-conic-gradient(#333 0% 25%, #222 0% 50%)',
                    backgroundSize: '16px 16px',
                  } : {}),
                  ...(['rotate', 'mirror'].includes(activeTool) ? { overflow: 'visible' } : {}),
                }}
              >
                {activeTool === 'crop' && !croppedDataUrl ? (
                  <ReactCrop crop={crop} onChange={c => setCrop(c)}>
                    <img
                      ref={cropImgRef}
                      src={`${assetBase}/${previewAsset}${cacheBust ? `?v=${cacheBust}` : ''}`}
                      alt={previewAsset}
                      className="block"
                      style={{ maxHeight: 'calc(100vh - 220px)' }}
                    />
                  </ReactCrop>
                ) : (
                  <div className="relative" ref={previewContainerRef} style={{ backgroundColor: '#1a1a1a' }}>
                    {/* AI Edit: always show CanvasExpand with optional result overlay */}
                    {activeTool === 'ai-edit' ? (
                      <div className="flex items-center justify-center p-5">
                        <CanvasExpand
                          src={`${assetBase}/${previewAsset}${cacheBust ? `?v=${cacheBust}` : ''}`}
                          value={aiEditExpand}
                          onChange={setAiEditExpand}
                          resultSrc={(() => {
                            const idx = aiEditHovered ?? aiEditSelected
                            if (idx !== null && aiEditResults[idx]?.imageBytes) {
                              return `data:image/png;base64,${aiEditResults[idx].imageBytes}`
                            }
                            return null
                          })()}
                          maxHeight="calc(100vh - 280px)"
                        />
                      </div>
                    ) : /\.(mp4|webm|mov)$/i.test(previewAsset) && activeTool === 'none' && !bgResults.length && !mwResult && !cfResult && !croppedDataUrl ? (
                      <video
                        src={getPreviewSrc()}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="block max-w-full"
                        style={{ maxHeight: 'calc(100vh - 220px)' }}
                      />
                    ) : (
                      <img
                        ref={previewImgRef}
                        src={getPreviewSrc()}
                        alt={previewAsset}
                        className="block max-w-full"
                        style={{
                          maxHeight: 'calc(100vh - 220px)',
                          ...(activeTool === 'rotate' && rotateAngle !== 0 ? {
                            transform: `rotate(${rotateAngle}deg)`,
                            transition: 'transform 0.15s ease-out',
                          } : {}),
                          ...(activeTool === 'mirror' && mirrorAxis ? {
                            transform: mirrorAxis === 'horizontal' ? 'scaleX(-1)' : 'scaleY(-1)',
                            transition: 'transform 0.15s ease-out',
                          } : {}),
                        }}
                      />
                    )}
                    {/* Magic Wand: click overlay */}
                    {activeTool === 'magic-wand' && (
                      <div
                        className="absolute inset-0"
                        style={{ cursor: 'crosshair' }}
                        onClick={(e) => {
                          const img = previewImgRef.current
                          if (!img || !img.naturalWidth) return
                          const rect = img.getBoundingClientRect()
                          const scaleX = img.naturalWidth / rect.width
                          const scaleY = img.naturalHeight / rect.height
                          const clickX = Math.round((e.clientX - rect.left) * scaleX)
                          const clickY = Math.round((e.clientY - rect.top) * scaleY)
                          mwFloodFill(clickX, clickY)
                        }}
                      />
                    )}
                    {/* Color Fill: click overlay */}
                    {activeTool === 'color-fill' && (
                      <div
                        className="absolute inset-0"
                        style={{ cursor: 'crosshair' }}
                        onClick={(e) => {
                          const img = previewImgRef.current
                          if (!img || !img.naturalWidth) return
                          const rect = img.getBoundingClientRect()
                          const scaleX = img.naturalWidth / rect.width
                          const scaleY = img.naturalHeight / rect.height
                          const clickX = Math.round((e.clientX - rect.left) * scaleX)
                          const clickY = Math.round((e.clientY - rect.top) * scaleY)
                          cfSampleAndFill(clickX, clickY)
                        }}
                      />
                    )}
                    {/* Pivot overlay (not during tool use) */}
                    {!['ai-edit', 'magic-wand', 'rotate', 'color-fill', 'mirror'].includes(activeTool) && (() => {
                      const asset = activeTool === 'none' && hoveredAsset ? hoveredAsset : previewAsset
                      const match = asset ? getPartForAsset(asset) : undefined
                      // For state assets, read pivot from the state override if set
                      const pivot = match?.stateInfo
                        ? ((() => {
                            const owner = findNodeByPath(config.nodes, match.stateInfo!.ownerPath)
                            return owner?.states?.[match.stateInfo!.group]?.[match.stateInfo!.state]?.[match.stateInfo!.partId]?.pivot
                          })() ?? match.part.pivot ?? [0.5, 0.5])
                        : (match?.part.pivot || [0.5, 0.5])
                      return (
                        <div
                          className="absolute inset-0 cursor-crosshair"
                          onClick={async (e) => {
                            const img = previewImgRef.current
                            if (!img || !asset) return
                            const rect = img.getBoundingClientRect()
                            const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
                            const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
                            const pivotVal: [number, number] = [Math.round(px * 1000) / 1000, Math.round(py * 1000) / 1000]
                            if (match?.stateInfo) {
                              // Save pivot to the state override
                              updateStateOverridePivot(match.stateInfo.ownerPath, match.stateInfo.group, match.stateInfo.state, match.stateInfo.partId, pivotVal)
                            } else if (match) {
                              updatePart(match.path, { pivot: pivotVal })
                            } else if (config) {
                              // Auto-add as part at fixed scale
                              const w = Math.round((img.naturalWidth || 150) * ASSET_SCALE)
                              const h = Math.round((img.naturalHeight || 200) * ASSET_SCALE)
                              const canvasW = config.canvas.width
                              const canvasH = config.canvas.height
                              const maxZ = Math.max(0, ...resolvedParts.map(p => p.z))
                              const newPart: PartNode = {
                                type: 'part',
                                id: asset.replace(/\.[^.]+$/, ''),
                                asset,
                                x: Math.round((canvasW - w) / 2), y: Math.round((canvasH - h) / 2),
                                width: w, height: h,
                                z: maxZ + 1, visible: true, locked: false,
                                pivot: pivotVal,
                              }
                              setConfig({ ...config, nodes: addNodeAtPath(config.nodes, '', newPart) })
                              setDirty(true)
                            }
                          }}
                        >
                          <div
                            className="absolute w-5 h-5 -ml-2.5 -mt-2.5 pointer-events-none"
                            style={{ left: `${pivot[0] * 100}%`, top: `${pivot[1] * 100}%` }}
                          >
                            <svg viewBox="0 0 20 20" className="w-full h-full drop-shadow-[0_0_3px_rgba(0,0,0,0.9)]">
                              <line x1="10" y1="1" x2="10" y2="19" stroke="#facc15" strokeWidth="0.8" opacity="0.6" />
                              <line x1="1" y1="10" x2="19" y2="10" stroke="#facc15" strokeWidth="0.8" opacity="0.6" />
                              <circle cx="10" cy="10" r="4" fill="none" stroke="#facc15" strokeWidth="1.5" />
                              <circle cx="10" cy="10" r="1.2" fill="#facc15" />
                            </svg>
                          </div>
                        </div>
                      )
                    })()}
                  </div>
                )}
              </div>

              {/* ── Rotate inline controls ── */}
              {activeTool === 'rotate' && (
                <div className="flex flex-col items-center gap-2 mt-2 w-full max-w-md">
                  <div className="flex items-center gap-3 w-full">
                    <RotateCcw
                      className="w-3.5 h-3.5 text-white/45 cursor-pointer hover:text-white/60 transition-colors shrink-0"
                      onClick={() => setRotateAngle(a => Math.max(-180, a - 1))}
                    />
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={rotateAngle}
                      onChange={e => setRotateAngle(Number(e.target.value))}
                      className="flex-1 h-1 accent-teal-400"
                    />
                    <RotateCw
                      className="w-3.5 h-3.5 text-white/45 cursor-pointer hover:text-white/60 transition-colors shrink-0"
                      onClick={() => setRotateAngle(a => Math.min(180, a + 1))}
                    />
                    <span className="text-xs text-white/50 font-mono w-10 text-right shrink-0">{rotateAngle}°</span>
                  </div>
                  <div className="flex gap-1.5">
                    {[-90, -45, 0, 45, 90, 180].map(a => (
                      <button
                        key={a}
                        onClick={() => setRotateAngle(a)}
                        className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors
                          ${rotateAngle === a
                            ? 'bg-teal-500/20 border-teal-400/30 text-teal-300'
                            : 'bg-white/[0.04] border-white/[0.08] text-white/40 hover:text-white/60'}`}
                      >
                        {a === 0 ? 'Reset' : `${a}°`}
                      </button>
                    ))}
                  </div>
                  {rotateAngle !== 0 && (
                    <div className="flex gap-2 mt-1">
                      <button
                        onClick={() => saveRotate(false)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                                   bg-blue-500/20 text-blue-300 border border-blue-400/20
                                   hover:bg-blue-500/30 transition-colors"
                      >
                        <Save className="w-3 h-3" /> Save
                      </button>
                      <button
                        onClick={() => saveRotate(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                                   bg-green-500/20 text-green-300 border border-green-400/20
                                   hover:bg-green-500/30 transition-colors"
                      >
                        <Plus className="w-3 h-3" /> Save as New
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* ── Mirror inline controls ── */}
              {activeTool === 'mirror' && (
                <div className="flex flex-col items-center gap-2 mt-2 w-full max-w-md">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setMirrorAxis(mirrorAxis === 'horizontal' ? null : 'horizontal')}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium border transition-colors
                        ${mirrorAxis === 'horizontal'
                          ? 'bg-cyan-500/20 border-cyan-400/30 text-cyan-300'
                          : 'bg-white/[0.04] border-white/[0.08] text-white/50 hover:text-white/70'}`}
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" /> Flip H
                    </button>
                    <button
                      onClick={() => setMirrorAxis(mirrorAxis === 'vertical' ? null : 'vertical')}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium border transition-colors
                        ${mirrorAxis === 'vertical'
                          ? 'bg-cyan-500/20 border-cyan-400/30 text-cyan-300'
                          : 'bg-white/[0.04] border-white/[0.08] text-white/50 hover:text-white/70'}`}
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5 rotate-90" /> Flip V
                    </button>
                  </div>
                  {mirrorAxis && (
                    <div className="flex gap-2 mt-1">
                      <button
                        onClick={() => saveMirror(false)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                                   bg-blue-500/20 text-blue-300 border border-blue-400/20
                                   hover:bg-blue-500/30 transition-colors"
                      >
                        <Save className="w-3 h-3" /> Save
                      </button>
                      <button
                        onClick={() => saveMirror(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
                                   bg-green-500/20 text-green-300 border border-green-400/20
                                   hover:bg-green-500/30 transition-colors"
                      >
                        <Plus className="w-3 h-3" /> Save as New
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="text-center">
                <div className="text-xs text-white/60">
                  {activeTool === 'none' && hoveredAsset ? hoveredAsset : previewAsset}
                </div>
                {activeTool !== 'crop' && (() => {
                  const asset = activeTool === 'none' && hoveredAsset ? hoveredAsset : previewAsset
                  const match = asset ? getPartForAsset(asset) : undefined
                  const statePivot = match?.stateInfo ? (() => {
                    const owner = findNodeByPath(config.nodes, match.stateInfo!.ownerPath)
                    return owner?.states?.[match.stateInfo!.group]?.[match.stateInfo!.state]?.[match.stateInfo!.partId]?.pivot
                  })() : undefined
                  const pivot = statePivot ?? match?.part.pivot ?? [0.5, 0.5]
                  const isDefault = !statePivot && !match?.part.pivot
                  return (
                    <div className="text-[10px] text-white/40 mt-1 font-mono flex items-center justify-center gap-2">
                      <Crosshair className="w-3 h-3 text-yellow-400/60" />
                      <span className={isDefault ? 'text-white/45' : ''}>
                        {pivot[0].toFixed(2)}, {pivot[1].toFixed(2)}
                        {isDefault && !match ? ' (click to set)' : isDefault ? ' (default)' : ''}
                      </span>
                    </div>
                  )
                })()}
                {activeTool === 'crop' && crop?.width && crop?.height && (
                  <div className="text-[10px] text-white/40 mt-1 font-mono">
                    x:{Math.round(crop.x)} y:{Math.round(crop.y)} w:{Math.round(crop.width)} h:{Math.round(crop.height)}
                    {cropImgRef.current && (
                      <span className="text-white/40 ml-2">
                        ({Math.round(crop.width * (cropImgRef.current.naturalWidth / cropImgRef.current.width))}
                        x{Math.round(crop.height * (cropImgRef.current.naturalHeight / cropImgRef.current.height))}px)
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* ── Composition canvas ── */
            <div
              ref={canvasRef}
              className="relative bg-neutral-900 rounded-lg shadow-2xl overflow-hidden"
              style={{
                width: config.canvas.width,
                height: config.canvas.height,
                maxWidth: '100%',
                aspectRatio: `${config.canvas.width} / ${config.canvas.height}`,
              }}
              onClick={() => setSelectedPath(null)}
            >
              <div
                className="absolute inset-0 opacity-[0.03]"
                style={{
                  backgroundImage: 'repeating-conic-gradient(#fff 0% 25%, transparent 0% 50%)',
                  backgroundSize: '20px 20px',
                }}
              />
              {resolvedParts.map(part => {
                if (!part.visible) return null
                const isSelected = selectedPath === part.path

                return (
                  <div
                    key={part.path}
                    style={{
                      position: 'absolute',
                      left: part.x,
                      top: part.y,
                      width: part.width,
                      height: part.height,
                      zIndex: part.z,
                      cursor: part.locked ? 'default' : 'move',
                      outline: isSelected ? '2px solid rgba(100,150,255,0.5)' : 'none',
                      outlineOffset: 1,
                      transformOrigin: part.pivot
                        ? `${part.pivot[0] * 100}% ${part.pivot[1] * 100}%`
                        : '50% 50%',
                    }}
                    onClick={(e) => { e.stopPropagation(); setSelectedPath(part.path) }}
                    onMouseDown={(e) => handleCanvasMouseDown(part.path, e)}
                  >
                    {/\.(mp4|webm|mov)$/i.test(part.asset) ? (
                      <video
                        key={part.asset}
                        src={`${assetBase}/${part.asset}`}
                        autoPlay
                        loop={part.loop ?? false}
                        muted
                        playsInline
                        className="w-full h-full object-contain pointer-events-none"
                      />
                    ) : (
                      <img
                        src={`${assetBase}/${part.asset}`}
                        alt={part.id}
                        className="w-full h-full object-contain pointer-events-none"
                        draggable={false}
                      />
                    )}
                    {isSelected && !part.locked && (
                      <div className="absolute -top-5 left-0 text-[9px] text-blue-300/60 whitespace-nowrap flex items-center gap-1">
                        <Move className="w-2.5 h-2.5" />
                        {part.id}
                      </div>
                    )}
                    {/* Pivot point marker */}
                    {part.pivot && (
                      isSelected ? (
                        <div
                          className="absolute w-5 h-5 -ml-2.5 -mt-2.5 cursor-grab active:cursor-grabbing z-50"
                          style={{ left: `${part.pivot[0] * 100}%`, top: `${part.pivot[1] * 100}%` }}
                          onMouseDown={(e) => handlePivotMouseDown(part.path, e)}
                        >
                          <svg viewBox="0 0 20 20" className="w-full h-full drop-shadow-[0_0_3px_rgba(0,0,0,0.9)]">
                            <line x1="10" y1="1" x2="10" y2="19" stroke="#facc15" strokeWidth="0.8" opacity="0.6" />
                            <line x1="1" y1="10" x2="19" y2="10" stroke="#facc15" strokeWidth="0.8" opacity="0.6" />
                            <circle cx="10" cy="10" r="4" fill="none" stroke="#facc15" strokeWidth="1.5" />
                            <circle cx="10" cy="10" r="1.2" fill="#facc15" />
                          </svg>
                        </div>
                      ) : (
                        <div
                          className="absolute w-2 h-2 -ml-1 -mt-1 rounded-full bg-yellow-400/70 pointer-events-none"
                          style={{ left: `${part.pivot[0] * 100}%`, top: `${part.pivot[1] * 100}%` }}
                        />
                      )
                    )}
                  </div>
                )
              })}

              {/* Camera viewport overlay */}
              {editorCamera.mode === 'lookAt' && editorCamera.target && (() => {
                // Find the target — prefer head parts for centering (face > body)
                const headParts = resolvedParts.filter(p =>
                  p.path.startsWith(editorCamera.target! + '.head.') || p.parentPath === editorCamera.target! + '.head'
                )
                const allTargetParts = resolvedParts.filter(p =>
                  p.id === editorCamera.target || p.path.startsWith(editorCamera.target! + '.')
                )
                const centerParts = headParts.length > 0 ? headParts : allTargetParts
                if (centerParts.length === 0) return null
                const canvasW = config.canvas.width
                const canvasH = config.canvas.height
                let sumX = 0, sumY = 0
                for (const p of centerParts) { sumX += p.x + p.width / 2; sumY += p.y + p.height / 2 }
                const cx = sumX / centerParts.length
                const cy = sumY / centerParts.length
                const z = editorCamera.zoom
                const viewW = canvasW / z
                const viewH = canvasH / z
                const left = cx - viewW / 2
                const top = cy - viewH / 2
                return (
                  <>
                    {/* Dimmed area outside camera */}
                    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 999 }}>
                      {/* Top bar */}
                      <div className="absolute left-0 right-0 top-0 bg-black/50" style={{ height: Math.max(0, top) }} />
                      {/* Bottom bar */}
                      <div className="absolute left-0 right-0 bottom-0 bg-black/50" style={{ height: Math.max(0, canvasH - top - viewH) }} />
                      {/* Left bar */}
                      <div className="absolute bg-black/50" style={{ left: 0, top: Math.max(0, top), width: Math.max(0, left), height: Math.min(viewH, canvasH) }} />
                      {/* Right bar */}
                      <div className="absolute bg-black/50" style={{ right: 0, top: Math.max(0, top), width: Math.max(0, canvasW - left - viewW), height: Math.min(viewH, canvasH) }} />
                    </div>
                    {/* Camera frame border */}
                    <div
                      className="absolute pointer-events-none border-2 border-purple-400/60 rounded-sm"
                      style={{
                        left, top, width: viewW, height: viewH,
                        zIndex: 1000,
                        boxShadow: '0 0 0 1px rgba(0,0,0,0.3)',
                      }}
                    >
                      <div className="absolute -top-5 left-1 text-[9px] text-purple-300/80 flex items-center gap-1 whitespace-nowrap">
                        <Camera className="w-3 h-3" />
                        {editorCamera.target} {editorCamera.zoom.toFixed(1)}x
                        {editorCamera.follow && <span className="text-purple-300/50">follow</span>}
                      </div>
                      {/* Crosshair at center */}
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4">
                        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-purple-400/30 -translate-x-1/2" />
                        <div className="absolute top-1/2 left-0 right-0 h-px bg-purple-400/30 -translate-y-1/2" />
                      </div>
                    </div>
                  </>
                )
              })()}
            </div>
          )}
        </div>

        {/* ── Right panel (always visible, tabbed) ── */}
        <div className="w-72 border-l border-white/[0.10] flex flex-col shrink-0">
          {/* Tab bar */}
          <div className="flex border-b border-white/[0.10] shrink-0">
            <button
              onClick={() => setRightTab('inspector')}
              className={`flex-1 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors
                ${rightTab === 'inspector' ? 'text-white/80 bg-white/[0.04]' : 'text-white/45 hover:text-white/65'}`}
            >
              <Eye className="w-3.5 h-3.5" />
              Inspector
            </button>
            <button
              onClick={() => setRightTab('script')}
              className={`flex-1 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors
                ${rightTab === 'script' ? 'text-white/80 bg-white/[0.04]' : 'text-white/45 hover:text-white/65'}`}
            >
              <Play className="w-3.5 h-3.5" />
              Script
            </button>
          </div>

          {rightTab === 'script' ? (
            <ScriptViewer script={DEFAULT_SCRIPT} onExecute={handleExecuteAction} />
          ) : (
            <>
              {/* States panel (compose mode with selection) */}
              {mode === 'compose' && selectedPath && (() => {
                const stateEntries = getStatesForPath(config.nodes, selectedPath)
                if (stateEntries.length === 0) return null
                return (
                  <div className="flex-1 overflow-y-auto">
                    {stateEntries.map(({ ownerPath, states }) => (
                      Object.entries(states).map(([groupName, stateGroup]) => {
                        const stateAssets = getStateAssets(findNodeByPath(config.nodes, ownerPath)!, groupName)
                        const currentState = activeStates[ownerPath]?.[groupName]
                        return (
                          <div key={`${ownerPath}.${groupName}`} className="p-3 border-b border-white/[0.10] space-y-2">
                            <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">
                              {groupName}
                              <span className="text-white/25 ml-1 normal-case">({ownerPath.split('.').pop()})</span>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {Object.entries(stateGroup).map(([stateName, _overrides]) => {
                                const asset = stateAssets[stateName]
                                const isActive = currentState === stateName
                                const isHover = hoverState?.ownerPath === ownerPath && hoverState?.group === groupName && hoverState?.state === stateName
                                return (
                                  <button
                                    key={stateName}
                                    onMouseEnter={() => setHoverState({ ownerPath, group: groupName, state: stateName })}
                                    onMouseLeave={() => setHoverState(null)}
                                    onClick={() => {
                                      setActiveStates(prev => {
                                        const copy = { ...prev }
                                        if (!copy[ownerPath]) copy[ownerPath] = {}
                                        copy[ownerPath] = { ...copy[ownerPath] }
                                        if (copy[ownerPath][groupName] === stateName) {
                                          delete copy[ownerPath][groupName]
                                        } else {
                                          copy[ownerPath][groupName] = stateName
                                        }
                                        return copy
                                      })
                                    }}
                                    className={`rounded-lg border overflow-hidden transition-all ${
                                      isActive
                                        ? 'border-blue-400/50 ring-1 ring-blue-400/20'
                                        : isHover
                                          ? 'border-white/[0.15]'
                                          : 'border-white/[0.10] hover:border-white/[0.15]'
                                    } ${asset ? 'aspect-square' : 'py-1.5 px-2'}`}
                                  >
                                    {asset ? (
                                      <div className="w-full h-full bg-white/[0.06] relative">
                                        <div className="absolute inset-0 opacity-[0.04]" style={{
                                          backgroundImage: 'repeating-conic-gradient(#fff 0% 25%, transparent 0% 50%)',
                                          backgroundSize: '8px 8px',
                                        }} />
                                        {/\.(mp4|webm|mov)$/i.test(asset) ? (
                                          <video
                                            src={`${assetBase}/${asset}${cacheBust ? `?v=${cacheBust}` : ''}`}
                                            autoPlay
                                            loop
                                            muted
                                            playsInline
                                            className="relative w-full h-full object-contain"
                                          />
                                        ) : (
                                          <img src={`${assetBase}/${asset}${cacheBust ? `?v=${cacheBust}` : ''}`} alt={stateName} className="relative w-full h-full object-contain" />
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-[10px] text-white/50">{stateName}</span>
                                    )}
                                  </button>
                                )
                              })}
                            </div>
                            <div className="text-[10px] text-white/45 text-center">
                              {currentState || 'default'}
                            </div>
                          </div>
                        )
                      })
                    ))}
                  </div>
                )
              })()}

              {/* Tools panel (assets mode with preview) */}
              {showToolsPanel && (
                <div className="flex-1 flex flex-col overflow-hidden">
            {/* Tool selector buttons */}
            <div className="p-3 border-b border-white/[0.10] space-y-2 shrink-0">
              <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Tools</div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setActiveTool(activeTool === 'bg-removal' ? 'none' : 'bg-removal')
                    setCrop(undefined); setCroppedDataUrl(null)
                    setCfColor(null); setCfResult(null)
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                             border transition-colors
                             ${activeTool === 'bg-removal'
                               ? 'bg-blue-500/20 border-blue-400/30 text-blue-300'
                               : 'bg-white/[0.04] border-white/[0.08] text-white/60 hover:text-white/80 hover:bg-white/[0.08]'}`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  BG Remove
                </button>
                <button
                  onClick={() => {
                    setActiveTool(activeTool === 'crop' ? 'none' : 'crop')
                    setBgResults([]); setBgSelected(null); setBgHovered(null)
                    setCrop(undefined); setCroppedDataUrl(null)
                    setCfColor(null); setCfResult(null)
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                             border transition-colors
                             ${activeTool === 'crop'
                               ? 'bg-blue-500/20 border-blue-400/30 text-blue-300'
                               : 'bg-white/[0.04] border-white/[0.08] text-white/60 hover:text-white/80 hover:bg-white/[0.08]'}`}
                >
                  <CropIcon className="w-3.5 h-3.5" />
                  Crop
                </button>
              </div>
              <div className="flex gap-2 mt-1">
                <button
                  onClick={() => {
                    setActiveTool(activeTool === 'ai-edit' ? 'none' : 'ai-edit')
                    setBgResults([]); setBgSelected(null); setBgHovered(null)
                    setCrop(undefined); setCroppedDataUrl(null)
                    setMwResult(null); setRotateAngle(0); setMirrorAxis(null)
                    setCfColor(null); setCfResult(null)
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                             border transition-colors
                             ${activeTool === 'ai-edit'
                               ? 'bg-purple-500/20 border-purple-400/30 text-purple-300'
                               : 'bg-white/[0.04] border-white/[0.08] text-white/60 hover:text-white/80 hover:bg-white/[0.08]'}`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Edit
                </button>
                <button
                  onClick={() => {
                    setActiveTool(activeTool === 'magic-wand' ? 'none' : 'magic-wand')
                    setBgResults([]); setBgSelected(null); setBgHovered(null)
                    setCrop(undefined); setCroppedDataUrl(null)
                    setMwResult(null); setCfColor(null); setCfResult(null)
                    setAiEditResults([]); setAiEditSelected(null)
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                             border transition-colors
                             ${activeTool === 'magic-wand'
                               ? 'bg-amber-500/20 border-amber-400/30 text-amber-300'
                               : 'bg-white/[0.04] border-white/[0.08] text-white/60 hover:text-white/80 hover:bg-white/[0.08]'}`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Wand
                </button>
              </div>
              <div className="flex gap-2 mt-1">
                <button
                  onClick={() => {
                    setActiveTool(activeTool === 'rotate' ? 'none' : 'rotate')
                    setBgResults([]); setBgSelected(null); setBgHovered(null)
                    setCrop(undefined); setCroppedDataUrl(null)
                    setMwResult(null); setRotateAngle(0); setMirrorAxis(null)
                    setCfColor(null); setCfResult(null)
                    setAiEditResults([]); setAiEditSelected(null)
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                             border transition-colors
                             ${activeTool === 'rotate'
                               ? 'bg-teal-500/20 border-teal-400/30 text-teal-300'
                               : 'bg-white/[0.04] border-white/[0.08] text-white/60 hover:text-white/80 hover:bg-white/[0.08]'}`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Rotate
                </button>
                <button
                  onClick={() => {
                    setActiveTool(activeTool === 'color-fill' ? 'none' : 'color-fill')
                    setBgResults([]); setBgSelected(null); setBgHovered(null)
                    setCrop(undefined); setCroppedDataUrl(null)
                    setMwResult(null); setRotateAngle(0); setMirrorAxis(null)
                    setCfColor(null); setCfResult(null)
                    setAiEditResults([]); setAiEditSelected(null)
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                             border transition-colors
                             ${activeTool === 'color-fill'
                               ? 'bg-pink-500/20 border-pink-400/30 text-pink-300'
                               : 'bg-white/[0.04] border-white/[0.08] text-white/60 hover:text-white/80 hover:bg-white/[0.08]'}`}
                >
                  <Pipette className="w-3.5 h-3.5" />
                  Fill
                </button>
                <button
                  onClick={() => {
                    setActiveTool(activeTool === 'mirror' ? 'none' : 'mirror')
                    setBgResults([]); setBgSelected(null); setBgHovered(null)
                    setCrop(undefined); setCroppedDataUrl(null)
                    setMwResult(null); setRotateAngle(0); setMirrorAxis(null)
                    setCfColor(null); setCfResult(null)
                    setAiEditResults([]); setAiEditSelected(null)
                    setMirrorAxis(null)
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                             border transition-colors
                             ${activeTool === 'mirror'
                               ? 'bg-cyan-500/20 border-cyan-400/30 text-cyan-300'
                               : 'bg-white/[0.04] border-white/[0.08] text-white/60 hover:text-white/80 hover:bg-white/[0.08]'}`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  Mirror
                </button>
              </div>
              {/* Video BG Remove — only for video assets */}
              {previewAsset && /\.(mp4|webm|mov)$/i.test(previewAsset) && (
                <div className="flex gap-2 mt-1">
                  <button
                    onClick={() => {
                      setActiveTool(activeTool === 'video-bg' ? 'none' : 'video-bg')
                      setBgResults([]); setBgSelected(null); setBgHovered(null)
                      setCrop(undefined); setCroppedDataUrl(null)
                      setMwResult(null); setRotateAngle(0); setMirrorAxis(null)
                      setCfColor(null); setCfResult(null)
                      setAiEditResults([]); setAiEditSelected(null)
                      setVbgResult(null); setVbgError(null)
                    }}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                               border transition-colors
                               ${activeTool === 'video-bg'
                                 ? 'bg-emerald-500/20 border-emerald-400/30 text-emerald-300'
                                 : 'bg-white/[0.04] border-white/[0.08] text-white/60 hover:text-white/80 hover:bg-white/[0.08]'}`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    Video BG
                  </button>
                </div>
              )}
            </div>

            {/* ── BG Removal panel ── */}
            {activeTool === 'bg-removal' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Scrollable content */}
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {/* Model selection */}
                  <div className="space-y-2">
                    <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Models</div>
                    {BG_MODELS.map(m => (
                      <label key={m.id} className="flex items-center gap-2 text-xs text-white/60 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={bgModels.includes(m.id)}
                          onChange={e => {
                            setBgModels(prev => {
                              const next = e.target.checked ? [...prev, m.id] : prev.filter(id => id !== m.id)
                              if (next.length > 0) localStorage.setItem('muppet-bg-models', JSON.stringify(next))
                              return next
                            })
                          }}
                          className="rounded border-white/20 bg-white/5 text-blue-400 focus:ring-0 focus:ring-offset-0"
                        />
                        <span>{m.name}</span>
                        <span className="text-white/40 ml-auto">{m.speed}</span>
                      </label>
                    ))}
                  </div>

                  {/* Run button */}
                  <button
                    onClick={runBgRemoval}
                    disabled={bgRunning || bgModels.length === 0}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                               bg-blue-500/20 text-blue-300 border border-blue-400/20
                               hover:bg-blue-500/30 transition-colors
                               disabled:opacity-40 disabled:cursor-default"
                  >
                    {bgRunning ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <Scissors className="w-3.5 h-3.5" />
                        Remove Background
                      </>
                    )}
                  </button>

                  {/* Results */}
                  {bgResults.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Results</div>
                      <div className="grid grid-cols-1 gap-2">
                        {bgResults.map((result, i) => {
                          const modelInfo = BG_MODELS.find(m => m.id === result.model)
                          return (
                            <div
                              key={i}
                              onClick={() => !result.error && setBgSelected(i)}
                              onMouseEnter={() => !result.error && result.imageBytes && setBgHovered(i)}
                              onMouseLeave={() => setBgHovered(null)}
                              className={`rounded-lg border overflow-hidden cursor-pointer transition-all
                                ${bgSelected === i
                                  ? 'border-blue-400/50 bg-blue-500/10 ring-1 ring-blue-400/20'
                                  : 'border-white/[0.08] bg-white/[0.06] hover:border-white/[0.15]'}
                                ${result.error ? 'opacity-50 cursor-default' : ''}`}
                            >
                              {result.error ? (
                                <div className="p-3 text-xs text-red-400/70">
                                  <div className="font-medium">{modelInfo?.name}</div>
                                  <div className="text-[10px] mt-1">{result.error}</div>
                                </div>
                              ) : result.loading ? (
                                <div className="aspect-square flex flex-col items-center justify-center bg-white/[0.06]">
                                  <Loader2 className="w-5 h-5 animate-spin text-white/40 mb-1" />
                                  <span className="text-[10px] text-white/45">{modelInfo?.name}</span>
                                </div>
                              ) : (
                                <>
                                  <div className="aspect-square bg-neutral-900 relative">
                                    <div
                                      className="absolute inset-0 opacity-[0.06]"
                                      style={{
                                        backgroundImage: 'repeating-conic-gradient(#fff 0% 25%, transparent 0% 50%)',
                                        backgroundSize: '10px 10px',
                                      }}
                                    />
                                    <img
                                      src={`data:image/png;base64,${result.imageBytes}`}
                                      alt={`${modelInfo?.name} result`}
                                      className="relative w-full h-full object-contain"
                                    />
                                    {bgSelected === i && (
                                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center">
                                        <Check className="w-3 h-3 text-white" />
                                      </div>
                                    )}
                                  </div>
                                  <div className="px-2 py-1.5 flex items-center justify-between">
                                    <span className="text-[11px] text-white/60 font-medium">{modelInfo?.name}</span>
                                    {result.time && (
                                      <span className="text-[10px] text-white/45">{result.time.toFixed(1)}s</span>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Sticky action buttons at bottom */}
                {bgSelected !== null && (
                  <div className="border-t border-white/[0.10] p-3 space-y-2 shrink-0">
                    <button
                      onClick={() => saveBgResult(false)}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                 bg-blue-500/20 text-blue-300 border border-blue-400/20
                                 hover:bg-blue-500/30 transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save (Overwrite)
                    </button>
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveBgResult(true)}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                   bg-green-500/20 text-green-300 border border-green-400/20
                                   hover:bg-green-500/30 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Save as New
                      </button>
                      <button
                        onClick={() => { setBgResults([]); setBgSelected(null); setBgHovered(null) }}
                        className="flex items-center justify-center px-3 py-2 rounded-md text-xs font-medium
                                   bg-white/[0.04] text-white/60 border border-white/[0.08]
                                   hover:bg-white/[0.08] transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Crop panel ── */}
            {activeTool === 'crop' && (
              <div className="p-3 space-y-3">
                <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Crop</div>
                <p className="text-[11px] text-white/40">
                  Drag on the image to select the crop area, then apply.
                </p>

                {!croppedDataUrl ? (
                  <div className="flex gap-2">
                    <button
                      onClick={applyCrop}
                      disabled={!crop?.width || !crop?.height}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                 bg-blue-500/20 text-blue-300 border border-blue-400/20
                                 hover:bg-blue-500/30 transition-colors
                                 disabled:opacity-40 disabled:cursor-default"
                    >
                      <CropIcon className="w-3.5 h-3.5" />
                      Apply Crop
                    </button>
                    <button
                      onClick={() => setCrop(undefined)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                 bg-white/[0.04] text-white/60 border border-white/[0.08]
                                 hover:bg-white/[0.08] transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-[11px] text-green-400/80">Crop preview ready</div>
                    <button
                      onClick={() => saveCrop(false)}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                 bg-blue-500/20 text-blue-300 border border-blue-400/20
                                 hover:bg-blue-500/30 transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save (Overwrite)
                    </button>
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveCrop(true)}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                   bg-green-500/20 text-green-300 border border-green-400/20
                                   hover:bg-green-500/30 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Save as New
                      </button>
                      <button
                        onClick={() => { setCroppedDataUrl(null); setCrop(undefined) }}
                        className="flex items-center justify-center px-3 py-2 rounded-md text-xs font-medium
                                   bg-white/[0.04] text-white/60 border border-white/[0.08]
                                   hover:bg-white/[0.08] transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── AI Edit panel ── */}
            {activeTool === 'ai-edit' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">AI Edit</div>

                  {/* Prompt presets */}
                  <div className="space-y-1">
                    <div className="text-[10px] text-white/45">Quick presets:</div>
                    <div className="flex flex-wrap gap-1">
                      {PROMPT_PRESETS.map(p => (
                        <button
                          key={p.label}
                          onClick={() => setAiEditPrompt(p.prompt)}
                          className="text-[10px] px-2 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-white/50
                                     hover:text-white/70 hover:bg-white/[0.08] transition-colors"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Prompt input */}
                  <textarea
                    value={aiEditPrompt}
                    onChange={e => setAiEditPrompt(e.target.value)}
                    placeholder="Describe the edit..."
                    rows={3}
                    className="w-full bg-white/[0.04] border border-white/[0.08] rounded-md px-2.5 py-2 text-xs text-white/80
                               placeholder:text-white/45 focus:outline-none focus:border-purple-400/40 resize-none"
                  />

                  {/* Canvas expand — drag handles on preview, presets here */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Expand Canvas</div>
                    <p className="text-[10px] text-white/35">Drag edges on the preview to expand. Or use presets:</p>
                    <div className="flex gap-1 flex-wrap">
                      {[
                        { label: '+50 all', v: { top: 50, right: 50, bottom: 50, left: 50 } },
                        { label: '+100 all', v: { top: 100, right: 100, bottom: 100, left: 100 } },
                        { label: '+80 bottom', v: { top: 0, right: 0, bottom: 80, left: 0 } },
                        { label: '+80 top', v: { top: 80, right: 0, bottom: 0, left: 0 } },
                        { label: '+60 sides', v: { top: 0, right: 60, bottom: 0, left: 60 } },
                      ].map(p => (
                        <button
                          key={p.label}
                          onClick={() => setAiEditExpand(p.v)}
                          className="text-[9px] px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06] text-white/40
                                     hover:text-white/60 hover:bg-white/[0.08] transition-colors"
                        >
                          {p.label}
                        </button>
                      ))}
                      {(aiEditExpand.top + aiEditExpand.right + aiEditExpand.bottom + aiEditExpand.left > 0) && (
                        <button
                          onClick={() => setAiEditExpand({ top: 0, right: 0, bottom: 0, left: 0 })}
                          className="text-[9px] px-1.5 py-0.5 rounded bg-red-500/10 border border-red-400/20 text-red-300/60
                                     hover:text-red-300/80 hover:bg-red-500/20 transition-colors"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    {(aiEditExpand.top + aiEditExpand.right + aiEditExpand.bottom + aiEditExpand.left > 0) && (
                      <div className="text-[10px] text-purple-300/60 font-mono">
                        T:{aiEditExpand.top} R:{aiEditExpand.right} B:{aiEditExpand.bottom} L:{aiEditExpand.left}
                      </div>
                    )}
                  </div>

                  {/* Model selection */}
                  <div className="space-y-2">
                    <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Models</div>
                    {EDIT_MODELS.map(m => (
                      <label key={m.id} className="flex items-center gap-2 text-xs text-white/60 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aiEditModels.includes(m.id)}
                          onChange={e => {
                            setAiEditModels(prev => {
                              const next = e.target.checked ? [...prev, m.id] : prev.filter(id => id !== m.id)
                              if (next.length > 0) localStorage.setItem('muppet-ai-edit-models', JSON.stringify(next))
                              return next
                            })
                          }}
                          className="rounded border-white/20 bg-white/5 text-purple-400 focus:ring-0 focus:ring-offset-0"
                        />
                        <span>{m.name}</span>
                        <span className="text-white/40 ml-auto">{m.speed}</span>
                      </label>
                    ))}
                  </div>

                  {/* Run button */}
                  <button
                    onClick={runAiEdit}
                    disabled={aiEditRunning || aiEditModels.length === 0 || !aiEditPrompt.trim()}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                               bg-purple-500/20 text-purple-300 border border-purple-400/20
                               hover:bg-purple-500/30 transition-colors
                               disabled:opacity-40 disabled:cursor-default"
                  >
                    {aiEditRunning ? (
                      <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Editing...</>
                    ) : (
                      <><Sparkles className="w-3.5 h-3.5" /> Run AI Edit</>
                    )}
                  </button>

                  {/* Error */}
                  {aiEditError && (
                    <div className="text-xs text-red-400/70 bg-red-500/10 border border-red-400/20 rounded-md p-2">
                      {aiEditError}
                    </div>
                  )}

                  {/* Results */}
                  {aiEditResults.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Results</div>
                      <div className="grid grid-cols-1 gap-2">
                        {aiEditResults.map((result, i) => {
                          const modelInfo = EDIT_MODELS.find(m => m.id === result.model)
                          return (
                            <div
                              key={i}
                              onClick={() => !result.error && !result.loading && setAiEditSelected(i)}
                              onMouseEnter={() => !result.error && result.imageBytes && setAiEditHovered(i)}
                              onMouseLeave={() => setAiEditHovered(null)}
                              className={`rounded-lg border overflow-hidden cursor-pointer transition-all
                                ${aiEditSelected === i
                                  ? 'border-purple-400/50 bg-purple-500/10 ring-1 ring-purple-400/20'
                                  : 'border-white/[0.08] bg-white/[0.06] hover:border-white/[0.15]'}
                                ${result.error ? 'opacity-50 cursor-default' : ''}`}
                            >
                              {result.error ? (
                                <div className="p-3 text-xs text-red-400/70">
                                  <div className="font-medium">{modelInfo?.name}</div>
                                  <div className="text-[10px] mt-1">{result.error}</div>
                                </div>
                              ) : result.loading ? (
                                <div className="aspect-square flex flex-col items-center justify-center bg-white/[0.06]">
                                  <Loader2 className="w-5 h-5 animate-spin text-white/40 mb-1" />
                                  <span className="text-[10px] text-white/45">{modelInfo?.name}</span>
                                </div>
                              ) : (
                                <>
                                  <div className="bg-neutral-900 relative">
                                    <img
                                      src={`data:image/png;base64,${result.imageBytes}`}
                                      alt={`${modelInfo?.name} result`}
                                      className="relative w-full object-contain"
                                    />
                                    {aiEditSelected === i && (
                                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-purple-500 flex items-center justify-center">
                                        <Check className="w-3 h-3 text-white" />
                                      </div>
                                    )}
                                  </div>
                                  <div className="px-2 py-1.5 flex items-center justify-between">
                                    <span className="text-[11px] text-white/60 font-medium">{modelInfo?.name}</span>
                                    {result.time && (
                                      <span className="text-[10px] text-white/45">{result.time.toFixed(1)}s</span>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Save buttons */}
                {aiEditSelected !== null && (
                  <div className="border-t border-white/[0.10] p-3 space-y-2 shrink-0">
                    <button
                      onClick={() => saveAiEdit(false)}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                 bg-blue-500/20 text-blue-300 border border-blue-400/20
                                 hover:bg-blue-500/30 transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" /> Save (Overwrite)
                    </button>
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveAiEdit(true)}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                   bg-green-500/20 text-green-300 border border-green-400/20
                                   hover:bg-green-500/30 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" /> Save as New
                      </button>
                      <button
                        onClick={() => { setAiEditResults([]); setAiEditSelected(null); setAiEditHovered(null) }}
                        className="flex items-center justify-center px-3 py-2 rounded-md text-xs font-medium
                                   bg-white/[0.04] text-white/60 border border-white/[0.08]
                                   hover:bg-white/[0.08] transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Magic Wand panel ── */}
            {activeTool === 'magic-wand' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Magic Wand</div>
                  <p className="text-[11px] text-white/40">
                    Click on a color in the image to select and remove it (make transparent). Great for removing white fills, solid backgrounds, etc.
                  </p>

                  {/* Tolerance */}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-white/45">Tolerance:</span>
                    <input
                      type="range"
                      min={5}
                      max={80}
                      value={mwTolerance}
                      onChange={e => setMwTolerance(Number(e.target.value))}
                      className="flex-1 h-1 accent-amber-400"
                    />
                    <span className="text-[10px] text-white/40 w-6 text-right">{mwTolerance}</span>
                  </div>

                  {mwResult && (
                    <button
                      onClick={() => setMwResult(null)}
                      className="text-[10px] text-white/45 hover:text-white/65 underline"
                    >
                      Undo / try again
                    </button>
                  )}
                </div>

                {/* Save buttons */}
                {mwResult && (
                  <div className="border-t border-white/[0.10] p-3 space-y-2 shrink-0">
                    <button
                      onClick={() => saveMagicWand(false)}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                 bg-blue-500/20 text-blue-300 border border-blue-400/20
                                 hover:bg-blue-500/30 transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" /> Save (Overwrite)
                    </button>
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveMagicWand(true)}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                   bg-green-500/20 text-green-300 border border-green-400/20
                                   hover:bg-green-500/30 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" /> Save as New
                      </button>
                      <button
                        onClick={() => setMwResult(null)}
                        className="flex items-center justify-center px-3 py-2 rounded-md text-xs font-medium
                                   bg-white/[0.04] text-white/60 border border-white/[0.08]
                                   hover:bg-white/[0.08] transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Color Fill panel ── */}
            {activeTool === 'color-fill' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Color Fill</div>
                  <p className="text-[10px] text-white/45">
                    Click on the asset to sample a color. All non-transparent pixels will be filled with that color.
                  </p>
                  {cfColor && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <div data-no-invert className="w-6 h-6 rounded border border-white/20" style={{ backgroundColor: cfColor }} />
                        <span className="text-xs text-white/60 font-mono">{cfColor}</span>
                      </div>
                      <p className="text-[10px] text-white/45">Click again to sample a different color.</p>
                    </div>
                  )}
                </div>
                {cfResult && (
                  <div className="p-3 border-t border-white/[0.10] flex flex-col gap-2 shrink-0">
                    <button
                      onClick={() => saveColorFill(false)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                 bg-pink-500/20 text-pink-300 border border-pink-400/30
                                 hover:bg-pink-500/30 transition-colors"
                    >
                      <Save className="w-3 h-3" /> Overwrite
                    </button>
                    <button
                      onClick={() => saveColorFill(true)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                 bg-white/[0.04] text-white/60 border border-white/[0.08]
                                 hover:bg-white/[0.08] hover:text-white/70 transition-colors"
                    >
                      <Plus className="w-3 h-3" /> Save as New
                    </button>
                    <button
                      onClick={() => { setCfColor(null); setCfResult(null) }}
                      className="text-[10px] text-white/45 hover:text-white/65 transition-colors text-center"
                    >
                      Reset
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── Rotate panel (controls are inline with preview) ── */}
            {activeTool === 'rotate' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Rotate</div>
                  <p className="text-[10px] text-white/45">
                    Use the slider below the preview to rotate. Click a preset angle or drag the slider for fine control.
                  </p>
                </div>
              </div>
            )}

            {/* ── Mirror panel (controls are inline with preview) ── */}
            {activeTool === 'mirror' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Mirror</div>
                  <p className="text-[10px] text-white/45">
                    Click Flip H or Flip V below the preview to mirror the image horizontally or vertically.
                  </p>
                </div>
              </div>
            )}

            {/* ── Video BG Removal panel ── */}
            {activeTool === 'video-bg' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Video BG Remove</div>
                  <p className="text-[10px] text-white/45">
                    Remove a solid-color background from video, converting to WebM with alpha transparency.
                    Uses ffmpeg colorkey filter.
                  </p>

                  {/* Key color */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] text-white/45">Key color</div>
                    <div className="flex gap-2 items-center">
                      <div className="w-6 h-6 rounded border border-white/20" style={{ backgroundColor: `#${vbgKeyColor}` }} />
                      <div className="flex gap-1">
                        {[
                          { label: 'Black', color: '000000' },
                          { label: 'Green', color: '00FF00' },
                          { label: 'Blue', color: '0000FF' },
                          { label: 'White', color: 'FFFFFF' },
                        ].map(p => (
                          <button
                            key={p.color}
                            onClick={() => setVbgKeyColor(p.color)}
                            className={`text-[9px] px-1.5 py-0.5 rounded border transition-colors
                              ${vbgKeyColor === p.color
                                ? 'bg-emerald-500/20 border-emerald-400/30 text-emerald-300'
                                : 'bg-white/[0.04] border-white/[0.08] text-white/40 hover:text-white/60'}`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Similarity */}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-white/45 w-16">Similarity</span>
                    <input
                      type="range"
                      min={0.01}
                      max={0.5}
                      step={0.01}
                      value={vbgSimilarity}
                      onChange={e => setVbgSimilarity(Number(e.target.value))}
                      className="flex-1 h-1 accent-emerald-400"
                    />
                    <span className="text-[10px] text-white/40 w-8 text-right font-mono">{vbgSimilarity}</span>
                  </div>

                  {/* Blend */}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-white/45 w-16">Blend</span>
                    <input
                      type="range"
                      min={0.0}
                      max={0.5}
                      step={0.01}
                      value={vbgBlend}
                      onChange={e => setVbgBlend(Number(e.target.value))}
                      className="flex-1 h-1 accent-emerald-400"
                    />
                    <span className="text-[10px] text-white/40 w-8 text-right font-mono">{vbgBlend}</span>
                  </div>

                  {/* Run button */}
                  <button
                    onClick={runVideoBgRemoval}
                    disabled={vbgRunning}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                               bg-emerald-500/20 text-emerald-300 border border-emerald-400/20
                               hover:bg-emerald-500/30 transition-colors
                               disabled:opacity-40 disabled:cursor-default"
                  >
                    {vbgRunning ? (
                      <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Converting...</>
                    ) : (
                      <><Film className="w-3.5 h-3.5" /> Remove Background</>
                    )}
                  </button>

                  {vbgError && (
                    <div className="text-xs text-red-400/70 bg-red-500/10 border border-red-400/20 rounded-md p-2">
                      {vbgError}
                    </div>
                  )}

                  {/* Result preview */}
                  {vbgResult && (
                    <div className="space-y-2">
                      <div className="text-[10px] uppercase tracking-wider text-white/45 font-semibold">Result</div>
                      <div className="rounded-lg border border-emerald-400/20 overflow-hidden bg-neutral-900 relative">
                        <div
                          className="absolute inset-0 opacity-[0.06]"
                          style={{
                            backgroundImage: 'repeating-conic-gradient(#fff 0% 25%, transparent 0% 50%)',
                            backgroundSize: '10px 10px',
                          }}
                        />
                        <video
                          src={`data:video/webm;base64,${vbgResult}`}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="relative w-full object-contain"
                          style={{ maxHeight: 200 }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Save buttons */}
                {vbgResult && (
                  <div className="border-t border-white/[0.10] p-3 space-y-2 shrink-0">
                    <button
                      onClick={() => saveVideoBgResult(false)}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                 bg-emerald-500/20 text-emerald-300 border border-emerald-400/20
                                 hover:bg-emerald-500/30 transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" /> Save as WebM
                    </button>
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveVideoBgResult(true)}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium
                                   bg-green-500/20 text-green-300 border border-green-400/20
                                   hover:bg-green-500/30 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" /> Save as New
                      </button>
                      <button
                        onClick={() => { setVbgResult(null); setVbgError(null) }}
                        className="flex items-center justify-center px-3 py-2 rounded-md text-xs font-medium
                                   bg-white/[0.04] text-white/60 border border-white/[0.08]
                                   hover:bg-white/[0.08] transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
                </div>
              )}

              {/* Empty state when nothing is selected */}
              {!showToolsPanel && !(mode === 'compose' && selectedPath && getStatesForPath(config.nodes, selectedPath).length > 0) && (
                <div className="flex-1 flex items-center justify-center p-4">
                  <p className="text-[11px] text-white/30 text-center">
                    {mode === 'compose'
                      ? 'Select an actor or part to inspect its states'
                      : 'Select an asset to view tools'}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Asset dialogs (rename / duplicate / delete) ── */}
      <Dialog open={dialogMode !== null} onOpenChange={(open) => { if (!open) setDialogMode(null) }}>
        {dialogMode === 'delete' ? (
          <>
            <DialogHeader>
              <DialogTitle>Delete asset</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete <span className="font-medium text-white">{dialogAsset}</span>? This cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogMode(null)}>Cancel</Button>
              <Button variant="destructive" onClick={handleDialogConfirm}>Delete</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>
                {dialogMode === 'rename' ? 'Rename asset' : dialogMode === 'save-as-new' ? 'Save as new asset' : 'Duplicate asset'}
              </DialogTitle>
              <DialogDescription>
                {dialogMode === 'rename'
                  ? 'Enter a new filename for the asset.'
                  : dialogMode === 'save-as-new'
                    ? 'Enter a filename for the new asset.'
                    : 'Enter a filename for the copy.'}
              </DialogDescription>
            </DialogHeader>
            <Input
              value={dialogInput}
              onChange={e => setDialogInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleDialogConfirm() }}
              autoFocus
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => { setDialogMode(null); setPendingSaveData(null) }}>Cancel</Button>
              <Button onClick={handleDialogConfirm}>
                {dialogMode === 'rename' ? 'Rename' : dialogMode === 'save-as-new' ? 'Save' : 'Duplicate'}
              </Button>
            </DialogFooter>
          </>
        )}
      </Dialog>
    </div>
  )
}

// ─── Property input ──────────────────────────────────────────────────────────

function PropInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[10px] text-white/45 w-3">{label}</span>
      <input
        type="number"
        value={value}
        onChange={e => onChange(parseInt(e.target.value) || 0)}
        className="flex-1 bg-white/[0.04] border border-white/[0.08] rounded px-2 py-1 text-xs text-white/60
                   outline-none focus:border-white/20 w-full"
      />
    </div>
  )
}

// ─── Script Viewer ───────────────────────────────────────────────────────────

const ACTION_STYLES: Record<string, { icon: typeof Play; color: string; bg: string }> = {
  say:          { icon: MessageSquare, color: 'text-blue-300',   bg: 'bg-blue-500/10 border-blue-500/20' },
  moveTo:       { icon: ArrowRight,    color: 'text-green-300',  bg: 'bg-green-500/10 border-green-500/20' },
  wait:         { icon: Clock,         color: 'text-white/40',   bg: 'bg-white/[0.03] border-white/[0.06]' },
  setState:     { icon: Palette,       color: 'text-amber-300',  bg: 'bg-amber-500/10 border-amber-500/20' },
  camera:       { icon: Camera,        color: 'text-purple-300', bg: 'bg-purple-500/10 border-purple-500/20' },
  playSequence: { icon: Play,          color: 'text-cyan-300',   bg: 'bg-cyan-500/10 border-cyan-500/20' },
  bgMusic:      { icon: Music,         color: 'text-pink-300',   bg: 'bg-pink-500/10 border-pink-500/20' },
  stopMusic:    { icon: VolumeX,       color: 'text-pink-300/60',bg: 'bg-pink-500/5 border-pink-500/10' },
}

function getActionLabel(action: SceneAction): string {
  switch (action.type) {
    case 'say':
      return action.text.length > 50 ? action.text.slice(0, 50) + '...' : action.text
    case 'moveTo':
      return `${action.target ? action.target + ' ' : ''}x:${action.x} ${action.ms}ms`
    case 'wait':
      return `${action.ms}ms`
    case 'setState':
      return `${action.target} ${action.group}=${action.value}`
    case 'camera':
      if (action.mode === 'fullFrame') return 'Full frame'
      return `${action.target} ${typeof action.zoom === 'string' ? action.zoom : ''} ${action.follow ? '+follow' : ''}`.trim()
    case 'playSequence':
      return `${action.target} ${action.value} ${action.ms}ms`
    case 'bgMusic':
      return action.src.split('/').pop() || action.src
    case 'stopMusic':
      return action.fadeMs ? `fade ${action.fadeMs}ms` : 'stop'
    default:
      return JSON.stringify(action).slice(0, 40)
  }
}

const EXECUTABLE_TYPES = new Set(['setState', 'camera'])

function ScriptViewer({ script, onExecute }: { script: SceneAction[]; onExecute?: (action: SceneAction) => void }) {
  // Group consecutive setState actions for compact display
  const groups: { actions: SceneAction[]; startIdx: number }[] = []
  let i = 0
  while (i < script.length) {
    if (script[i].type === 'setState') {
      const start = i
      const batch: SceneAction[] = []
      while (i < script.length && script[i].type === 'setState') {
        batch.push(script[i])
        i++
      }
      groups.push({ actions: batch, startIdx: start })
    } else {
      groups.push({ actions: [script[i]], startIdx: i })
      i++
    }
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-2 space-y-0.5">
        {groups.map(({ actions, startIdx }) => {
          if (actions.length > 1 && actions[0].type === 'setState') {
            // Grouped setState batch
            const canExec = !!onExecute
            return (
              <div key={startIdx} className="rounded-md border bg-amber-500/10 border-amber-500/20 px-2 py-1.5">
                <div className="flex items-center gap-1.5 mb-1">
                  <Palette className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="text-[10px] text-amber-300/70 font-medium">{actions.length} state changes</span>
                  {canExec && (
                    <button
                      onClick={() => actions.forEach(a => onExecute(a))}
                      className="ml-auto flex items-center gap-0.5 text-[9px] text-amber-300/50 hover:text-amber-300 transition-colors"
                      title="Apply all state changes"
                    >
                      <Play className="w-2.5 h-2.5" />
                      all
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {actions.map((a, j) => {
                    const sa = a as SceneAction & { type: 'setState' }
                    return (
                      <button
                        key={j}
                        onClick={() => onExecute?.(a)}
                        className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200/70 font-mono
                                   hover:bg-amber-500/25 hover:text-amber-200 transition-colors cursor-pointer"
                        title={`Apply: ${sa.target} ${sa.group}=${sa.value}`}
                      >
                        {sa.target.split('.').pop()}.{sa.group}={sa.value}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          }

          const action = actions[0]
          const style = ACTION_STYLES[action.type]
          const IconComponent = style?.icon || Play
          const colorClass = style?.color || 'text-white/50'
          const bgClass = style?.bg || 'bg-white/[0.03] border-white/[0.06]'
          const canExec = EXECUTABLE_TYPES.has(action.type) && !!onExecute

          // Compact wait display
          if (action.type === 'wait') {
            return (
              <div key={startIdx} className="flex items-center gap-1.5 px-2 py-0.5 opacity-50">
                <div className="flex-1 border-t border-dashed border-white/10" />
                <span className="text-[9px] text-white/35 font-mono">{(action as { ms: number }).ms}ms</span>
                <div className="flex-1 border-t border-dashed border-white/10" />
              </div>
            )
          }

          return (
            <div key={startIdx} className={`rounded-md border px-2 py-1.5 flex items-start gap-1.5 group/action ${bgClass}`}>
              <IconComponent className={`w-3 h-3 mt-0.5 shrink-0 ${colorClass}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className={`text-[10px] font-semibold ${colorClass}`}>
                    {action.type}
                  </span>
                  {action.type === 'camera' && (
                    <span className="text-[9px] text-purple-300/50 font-mono">
                      {(action as { mode: string }).mode}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-white/50 truncate font-mono mt-0.5">
                  {getActionLabel(action)}
                </div>
              </div>
              {canExec ? (
                <button
                  onClick={() => onExecute(action)}
                  className={`shrink-0 mt-0.5 p-0.5 rounded transition-colors opacity-40 hover:opacity-100 group-hover/action:opacity-70 ${colorClass}`}
                  title={`Execute ${action.type}`}
                >
                  <Play className="w-3 h-3" />
                </button>
              ) : 'ms' in action ? (
                <span className="text-[9px] text-white/25 font-mono shrink-0 mt-0.5">
                  {(action as { ms: number }).ms}ms
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
