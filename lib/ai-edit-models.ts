// AI Image Editing models configuration

export interface EditModel {
  id: string
  name: string
  provider: string
  endpoint: string
  speed: 'fast' | 'medium' | 'slow'
  colorAccent: string
}

export const EDIT_MODELS: EditModel[] = [
  {
    id: 'gemini-3-pro',
    name: 'Gemini 3 Pro',
    provider: 'Google',
    endpoint: 'fal-ai/gemini-3-pro-image-preview/edit',
    speed: 'medium',
    colorAccent: 'blue',
  },
  {
    id: 'flux-2-max',
    name: 'FLUX.2 Max',
    provider: 'Black Forest Labs',
    endpoint: 'fal-ai/flux-2-max/edit',
    speed: 'slow',
    colorAccent: 'rose',
  },
  {
    id: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    provider: 'Nano Banana',
    endpoint: 'fal-ai/nano-banana-pro/edit',
    speed: 'medium',
    colorAccent: 'yellow',
  },
  {
    id: 'nano-banana-2',
    name: 'Nano Banana 2',
    provider: 'Nano Banana',
    endpoint: 'fal-ai/nano-banana-2/edit',
    speed: 'medium',
    colorAccent: 'amber',
  },
  {
    id: 'reve-edit',
    name: 'Reve Edit',
    provider: 'Reve',
    endpoint: 'fal-ai/reve/edit',
    speed: 'medium',
    colorAccent: 'purple',
  },
]

export const PROMPT_PRESETS = [
  { label: 'Remove eyes (white fill)', prompt: 'Remove the eyes completely and fill the eye areas with plain white color. Keep everything else identical.' },
  { label: 'Remove eyes (skin fill)', prompt: 'Remove the eyes and fill the eye areas with the surrounding skin/fur color to blend seamlessly. Keep everything else identical.' },
  { label: 'Smooth face', prompt: 'Remove all facial features (eyes, nose, mouth) and replace with smooth flat color matching the surrounding area. Keep the head shape and outline.' },
  { label: 'Remove mouth', prompt: 'Remove the mouth completely and fill with surrounding skin/fur color. Keep everything else identical.' },
]
