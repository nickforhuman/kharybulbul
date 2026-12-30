/**
 * Admin-panel-ready domain types for the Kharybulbul Gift Box Configurator.
 * When connecting a real backend/admin API, replace demo arrays in `src/data/catalog.demo.ts`
 * with API responses conforming to these interfaces.
 */

export type ConfigStepId =
  | 'box'
  | 'color'
  | 'cover'
  | 'text'
  | 'chocolates'
  | 'music'
  | 'checkout'

export type BoxViewMode = 'closed' | 'open'

export type BoxStyleType = 'chest-hinged' | 'sliding-slim' | 'sliding-square'

export type TextureFinish = 'linen' | 'velvet' | 'foil' | 'satin'

export interface BoxModelOption {
  id: string
  name: string
  shortName: string
  subtitle: string
  description: string
  tier: 'luxury' | 'standard'
  boxStyle: BoxStyleType
  /** Real product photo displayed in the box selector */
  previewImageUrl: string
  /** Feature flags per box model */
  supportsMusic: boolean
  supportsCoverImage: boolean
  /** Always false for Box 1 per requirement */
  hasCardSlot: boolean
  /** Default color pairings applied when selecting this box */
  defaultOuterColorId: string
  defaultInnerColorId: string
  /** Default lid cover preset for boxes that support cover images */
  defaultCoverId?: string
  /** Hardware/trim visual style */
  trimStyle: 'brass' | 'gold-foil'
  /** Base closed box width in virtual px */
  widthPx: number
  /** Base closed box height in virtual px */
  heightPx: number
  /** Rigid wall depth (3D side thickness) in px */
  depthPx: number
  /** Real-world display dimensions shown in UI */
  physicalWidthCm: number
  physicalHeightCm: number
  physicalDepthCm: number
  /** Chocolate tray layout */
  trayCols: number
  trayRows: number
  /** Base gift box price in AZN before chocolates & premium options */
  baseBoxPrice: number
  /** Music box chip module surcharge in AZN */
  musicModulePrice: number
  /** Feature tags for selector cards */
  badges: string[]
  isActive?: boolean
}

export interface BoxColorOption {
  id: string
  name: string
  subtitle: string
  /** Base hex color tinted realistically over the texture map */
  hex: string
  /** Secondary deeper shade for box wall depth and bevel shadows */
  edgeHex: string
  /** Recommended accent/trim tone */
  accentHex: string
  /** Contrast mode for embossed lid UI hints */
  isLight: boolean
  /** Material texture layer */
  finish: TextureFinish
  /** Optional dedicated full-color texture image URL (overrides tinting if present) */
  textureUrl?: string
  /** Optional surcharge in AZN */
  priceDelta: number
  isActive?: boolean
}

export interface LidCoverOption {
  id: string
  name: string
  description: string
  /** Full cover artwork URL (from admin panel presets) */
  imageUrl: string | null
  /** Optional preview thumbnail override */
  thumbnailUrl?: string | null
  /** Whether default lid text sits nicely on light or dark ground */
  tone: 'dark' | 'light'
  /** Optional surcharge in AZN */
  priceDelta: number
  isActive?: boolean
}

export type ChocolateRenderMode = 'auto' | 'auto-3d' | 'png-cutout' | 'dome'
export type ChocolateShape = 'truffle' | 'rocher' | 'ganache'
export type ChocolateFinish = 'matte' | 'glossy' | 'nutty'
export type ChocolateBgRemoval = 'auto' | 'none' | 'dark' | 'light'
export type ChocolateBaseShape = 'auto' | 'rounded-square' | 'circle' | 'oval'

export interface ChocolateOption {
  id: string
  name: string
  flavorNotes: string
  category: 'dark' | 'milk' | 'white' | 'nut' | 'fruit'
  weightGrams: number
  price: number
  /** Image URL or base64 data URL (PNG, JPG or WebP — auto-converted to 3D model) */
  imageUrl: string
  /** Original/stored image format */
  imageFormat?: 'png' | 'jpg' | 'webp'
  /** Whether the image contains transparent background pixels */
  hasTransparency?: boolean
  /** How the chocolate renders inside the 3D box & 2D cards */
  renderMode?: ChocolateRenderMode
  /** 3D geometry profile when rendered in `dome` mode */
  shape?: ChocolateShape
  /** Surface specular/roughness profile in 3D */
  finish?: ChocolateFinish
  /** Relative 3D thickness (0.2–0.9) for auto-3D & PNG cutout chocolates */
  thickness?: number
  /** Surface relief strength (0–1) extracted from image luminance in `auto-3d` mode */
  reliefStrength?: number
  /** Edge roundness/bevel factor (0.1–1) in `auto-3d` mode */
  bevel?: number
  /** Background removal strategy for opaque studio images in `auto-3d` mode */
  bgRemoval?: ChocolateBgRemoval
  /** Color distance threshold (12–110) for edge-connected background removal */
  bgThreshold?: number
  /** Mold base silhouette override in `auto-3d` mode */
  baseShape?: ChocolateBaseShape
  /** Optional CSS/canvas zoom scale (defaults to 1.0 for PNG/auto-3d, 1.38 for studio JPG domes) */
  imageScale?: number
  /** Optional subtle photographic grade for demo catalog variants */
  imageFilter?: string
  /** Subtle cavity rim / base chocolate tone */
  accentHex: string
  ingredients: string
  isActive?: boolean
  isDemo?: boolean
  createdAt?: string
}

export interface MusicTrack {
  id: string
  title: string
  artist: string
  filename: string
  audioUrl: string
  /** Mood/collection tag */
  mood: string
  /** Duration text resolved dynamically from audio metadata */
  durationLabel?: string
}

export type LidFontFamily = 'display' | 'script' | 'sans'
export type LidTextColorId = 'gold' | 'ivory' | 'emerald'
export type LidTextPosition = 'center' | 'top' | 'bottom'

export interface LidTextConfig {
  enabled: boolean
  title: string
  subtitle: string
  dedication: string
  fontFamily: LidFontFamily
  colorId: LidTextColorId
  position: LidTextPosition
}

export interface CustomerDetails {
  fullName: string
  phone: string
  city: string
  address: string
  deliveryDate: string
  note: string
}

export interface CameraPreset {
  viewMode: BoxViewMode
  scale: number
  x: number
  y: number
  rotateX: number
  rotateY: number
  label: string
  hint: string
}

export interface BoxDimensionsConfig {
  /** Base closed box width in virtual px */
  widthPx: number
  /** Base closed box height in virtual px */
  heightPx: number
  /** Rigid wall depth (3D side thickness) in px */
  depthPx: number
  /** Real-world display dimensions shown in UI */
  physicalWidthCm: number
  physicalHeightCm: number
  physicalDepthCm: number
  /** Chocolate tray layout (NO card compartment per requirement) */
  trayCols: number
  trayRows: number
  /** Base gift box price in AZN before chocolates & premium options */
  baseBoxPrice: number
  /** Music box chip module surcharge in AZN */
  musicModulePrice: number
}

/**
 * Admin-managed ready-made gift box set shown on the client side
 * (Landing page & Configurator quick-pick). Clicking a set loads its
 * exact box model, colors, cover, lid text, chocolates & music into the configurator.
 */
export interface ReadyBoxSet {
  id: string
  name: string
  description: string
  /** Optional short badge shown on client cards (e.g. "Ən Çox Satılan", "Yeni") */
  badge?: string
  /** Card photo (uploaded image data URL or box model preview photo) */
  imageUrl: string
  /** Box model ID */
  boxModelId: string
  outerColorId: string
  innerColorId: string
  /** Optional cover preset ID (for boxes with supportsCoverImage) */
  coverId?: string
  /** Optional music track ID (for boxes with supportsMusic) */
  musicId?: string | null
  /** Optional lid text configuration */
  lidText?: Partial<LidTextConfig>
  /** Chocolate slot IDs filling the tray (length up to trayCols * trayRows) */
  chocolateIds: Array<string | null>
  /** Fixed set price in AZN */
  price: number
  /** Optional compare-at / original price in AZN */
  compareAtPrice?: number | null
  isActive?: boolean
  isDemo?: boolean
  createdAt?: string
}
