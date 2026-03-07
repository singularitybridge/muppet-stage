// Scene configuration loaded from scene.json

export interface SceneLayer {
  id: string
  asset: string
  x: number
  y: number
  width: number
  height: number
  z: number
  visible: boolean
  locked: boolean
  role: string
  pivot?: [number, number] // normalized [0-1, 0-1] within the layer
}

export interface SceneConfig {
  name: string
  canvas: { width: number; height: number }
  layers: SceneLayer[]
  headVariants: Record<string, string>
  mouthVariants: Record<string, string>
  bgVariants?: Record<string, string>
}

// Puppet state driven by the director
export interface ScenePuppetState {
  x: number               // horizontal offset from base position
  emotion: string          // key into headVariants
  mouthShape: string       // key into mouthVariants, or '' for closed
  bgVariant: string        // key into bgVariants
  isWalking: boolean
  isTalking: boolean
  spokenText: string
}

// Rhubarb phonemes → mouth variant keys
// Preston Blair: A=closed, B-C=small, D=wide, E=rounded, F=teeth-lip, G=open-round, H=widest, X=rest
export const PHONEME_TO_MOUTH: Record<string, string> = {
  A: '',     // closed → use emotion head
  B: 'D',   // small open
  C: 'D',
  D: 'E',   // medium open
  E: 'D',   // rounded small
  F: 'D',   // teeth on lip
  G: 'E',   // open round
  H: 'H',   // wide open
  X: '',     // rest → use emotion head
}
