import { ASSET_CHOCOLATES } from '@/data/chocolateAssets'
import { removeBackground } from '../types/cutOutSugmentation'

import type { ChocolateBgRemoval, ChocolateOption } from '@/types/box'

/**
 * Admin-panel chocolate catalog persistence, image optimization, and smart
 * background-removal helpers for automatic Image-to-3D generation.
 */

const DB_NAME = 'kharybulbul-admin-db'
const DB_VERSION = 1
const STORE_NAME = 'catalog'
const CHOCOLATES_KEY = 'chocolates-v2'
const LEGACY_CHOCOLATES_KEY = 'chocolates'
const FALLBACK_STORAGE_KEY = 'kharybulbul-chocolates-v2'

export const MAX_IMAGE_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB
export const MAX_PNG_FILE_SIZE_BYTES = MAX_IMAGE_FILE_SIZE_BYTES
export const MAX_OPTIMIZED_DIMENSION_PX = 768

export type DetectedBgType = 'transparent' | 'dark' | 'light' | 'mixed'

export interface ProcessedChocolateImageResult {
  dataUrl: string
  format: 'png' | 'jpg' | 'webp'
  width: number
  height: number
  originalWidth: number
  originalHeight: number
  hasTransparency: boolean
  detectedBg: DetectedBgType
  bgRemoved: boolean
  trimmed: boolean
  dominantHex: string
  sizeBytes: number
}

export type ProcessedPngResult = ProcessedChocolateImageResult

export interface CutoutExtractionOptions {
  bgRemoval?: ChocolateBgRemoval
  bgThreshold?: number
  trimTransparentPadding?: boolean
  maxDimension?: number
}

export interface ExtractedCutoutResult {
  canvas: HTMLCanvasElement
  width: number
  height: number
  hasTransparency: boolean
  detectedBg: DetectedBgType
  bgRemoved: boolean
  trimmed: boolean
  dominantHex: string
}

/**
 * Returns true when a chocolate option should use automatic volumetric 3D
 * model generation directly from its image.
 */
export function isAuto3dChocolate(_ch: ChocolateOption): boolean {
  return false // otomatik 3D model üretimi kapalı
}

/**
 * Returns true when a chocolate option should be displayed using its PNG
 * silhouette (transparent cutout or background-removed auto-3D) instead of
 * circular studio-photo cropping.
 */
export function isPngCutoutChocolate(_ch: ChocolateOption): boolean {
  return true // her çikolata kendi silüetiyle gösterilsin
}
/**
 * Visual cache key covering every property that affects 2D/3D chocolate appearance.
 */
export function getChocolateVisualKey(ch: ChocolateOption): string {
  const urlSig =
    ch.imageUrl.length > 160
      ? `${ch.imageUrl.length}:${ch.imageUrl.slice(0, 48)}:${ch.imageUrl.slice(-48)}`
      : ch.imageUrl
  return [
    ch.id,
    urlSig,
    ch.imageFormat ?? '',
    ch.hasTransparency ? '1' : '0',
    ch.renderMode ?? 'auto',
    ch.shape ?? '',
    ch.finish ?? '',
    ch.thickness ?? '',
    ch.reliefStrength ?? '',
    ch.bevel ?? '',
    ch.bgRemoval ?? 'auto',
    ch.bgThreshold ?? '',
    ch.baseShape ?? 'auto',
    ch.imageScale ?? '',
    ch.imageFilter ?? '',
    ch.accentHex,
  ].join('|')
}

export function isPngFile(file: File): boolean {
  if (file.type === 'image/png') return true
  return /\.png$/i.test(file.name)
}

export function isSupportedChocolateImageFile(file: File): boolean {
  if (
    file.type === 'image/png' ||
    file.type === 'image/jpeg' ||
    file.type === 'image/jpg' ||
    file.type === 'image/webp'
  ) {
    return true
  }
  return /\.(png|jpe?g|webp)$/i.test(file.name)
}

function getFileFormat(file: File): 'png' | 'jpg' | 'webp' {
  if (file.type === 'image/png' || /\.png$/i.test(file.name)) return 'png'
  if (file.type === 'image/webp' || /\.webp$/i.test(file.name)) return 'webp'
  return 'jpg'
}

function loadFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Fayl oxunmadı.'))
      }
    }
    reader.onerror = () => reject(new Error('Fayl oxunarkən xəta baş verdi.'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Şəkil yüklənmədi.'))
    img.src = src
  })
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? ''
  return Math.round((base64.length * 3) / 4)
}

/**
 * Checks whether an image contains meaningful transparent pixels.
 */
export function detectImageTransparency(img: HTMLImageElement): boolean {
  const sampleSize = 96
  const canvas = document.createElement('canvas')
  canvas.width = sampleSize
  canvas.height = sampleSize
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  ctx.drawImage(img, 0, 0, sampleSize, sampleSize)
  try {
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data
    let transparentCount = 0
    for (let i = 3; i < data.length; i += 4) {
      if ((data[i] ?? 255) < 245) transparentCount++
    }
    return transparentCount >= 12
  } catch {
    return false
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return (
    '#' +
    clamp(r).toString(16).padStart(2, '0') +
    clamp(g).toString(16).padStart(2, '0') +
    clamp(b).toString(16).padStart(2, '0')
  )
}

function detectBackgroundProfile(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { bgType: DetectedBgType; bgR: number; bgG: number; bgB: number } {
  let transparentBorder = 0
  let totalBorder = 0
  let lumSum = 0
  let rSum = 0
  let gSum = 0
  let bSum = 0
  let opaqueBorder = 0
  let lumSqSum = 0

  const sampleBorderPixel = (x: number, y: number) => {
    const idx = (y * width + x) * 4
    const a = data[idx + 3] ?? 255
    totalBorder++
    if (a < 220) {
      transparentBorder++
      return
    }
    const r = data[idx] ?? 0
    const g = data[idx + 1] ?? 0
    const b = data[idx + 2] ?? 0
    const lum = r * 0.299 + g * 0.587 + b * 0.114
    opaqueBorder++
    rSum += r
    gSum += g
    bSum += b
    lumSum += lum
    lumSqSum += lum * lum
  }

  const step = Math.max(1, Math.floor(Math.min(width, height) / 48))
  for (let x = 0; x < width; x += step) {
    sampleBorderPixel(x, 0)
    sampleBorderPixel(x, height - 1)
  }
  for (let y = 0; y < height; y += step) {
    sampleBorderPixel(0, y)
    sampleBorderPixel(width - 1, y)
  }

  if (transparentBorder > totalBorder * 0.15) {
    return { bgType: 'transparent', bgR: 0, bgG: 0, bgB: 0 }
  }

  if (opaqueBorder === 0) {
    return { bgType: 'mixed', bgR: 0, bgG: 0, bgB: 0 }
  }

  const avgR = rSum / opaqueBorder
  const avgG = gSum / opaqueBorder
  const avgB = bSum / opaqueBorder
  const avgLum = lumSum / opaqueBorder
  const variance = Math.max(0, lumSqSum / opaqueBorder - avgLum * avgLum)
  const stdDev = Math.sqrt(variance)

  if (stdDev > 44) {
    return { bgType: 'mixed', bgR: avgR, bgG: avgG, bgB: avgB }
  }
  if (avgLum < 58) {
    return { bgType: 'dark', bgR: avgR, bgG: avgG, bgB: avgB }
  }
  if (avgLum > 188) {
    return { bgType: 'light', bgR: avgR, bgG: avgG, bgB: avgB }
  }
  return { bgType: 'mixed', bgR: avgR, bgG: avgG, bgB: avgB }
}

/**
 * Edge-connected flood-fill background removal.
 * Removes uniform dark or light studio backdrops touching the image borders
 * without deleting dark chocolate tones or bright cream filling inside the piece.
 */

function computeDominantColor(data: Uint8ClampedArray, width: number, height: number): string {
  let rSum = 0
  let gSum = 0
  let bSum = 0
  let weightSum = 0
  const step = Math.max(1, Math.floor(Math.min(width, height) / 40))
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4
      const a = data[idx + 3] ?? 255
      if (a < 180) continue
      const r = data[idx] ?? 0
      const g = data[idx + 1] ?? 0
      const b = data[idx + 2] ?? 0
      // Slightly prefer rich mid-tone pixels over pure specular highlights
      const lum = r * 0.299 + g * 0.587 + b * 0.114
      const w = lum > 24 && lum < 230 ? 1.5 : 0.4
      rSum += r * w
      gSum += g * w
      bSum += b * w
      weightSum += w
    }
  }
  if (weightSum <= 0) return '#6b4d3d'
  return rgbToHex(rSum / weightSum, gSum / weightSum, bSum / weightSum)
}

/**
 * Extracts a clean cutout canvas from any HTMLImageElement (transparent PNG or
 * opaque studio JPG/WebP). Used by both the Admin uploader and the runtime
 * automatic 3D chocolate model generator.
 */
export function extractCutoutCanvasFromImage(
  img: HTMLImageElement,
  options: CutoutExtractionOptions = {},
): ExtractedCutoutResult {
  const maxDim = options.maxDimension ?? MAX_OPTIMIZED_DIMENSION_PX
  const naturalW = img.naturalWidth || img.width
  const naturalH = img.naturalHeight || img.height
  const scale0 = Math.max(naturalW, naturalH) > maxDim ? maxDim / Math.max(naturalW, naturalH) : 1
  const workW = Math.max(16, Math.round(naturalW * scale0))
  const workH = Math.max(16, Math.round(naturalH * scale0))

  const work = document.createElement('canvas')
  work.width = workW
  work.height = workH
  const wctx = work.getContext('2d')!
  wctx.imageSmoothingEnabled = true
  wctx.imageSmoothingQuality = 'high'
  wctx.drawImage(img, 0, 0, workW, workH)

  const imgData = wctx.getImageData(0, 0, workW, workH)
  const { bgType } = detectBackgroundProfile(imgData.data, workW, workH)

  let bgRemoved = false
  if ((options.bgRemoval ?? 'auto') !== 'none' && bgType !== 'transparent') {
    const threshold = Math.max(10, Math.min(110, options.bgThreshold ?? 35))
    bgRemoved = removeBackground(imgData.data, workW, workH, threshold / 35)
    if (bgRemoved) wctx.putImageData(imgData, 0, 0)
  }
  // Re-evaluate alpha bounding box for trimming
  const pixels = imgData.data
  let minX = workW
  let minY = workH
  let maxX = -1
  let maxY = -1
  let transparentPixels = 0

  for (let y = 0; y < workH; y++) {
    for (let x = 0; x < workW; x++) {
      const alpha = pixels[(y * workW + x) * 4 + 3] ?? 255
      if (alpha < 240) transparentPixels++
      if (alpha > 20) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  const hasTransparency = transparentPixels >= 20
  let sx = 0
  let sy = 0
  let sw = workW
  let sh = workH
  let trimmed = false

  if (options.trimTransparentPadding !== false && hasTransparency && maxX >= minX && maxY >= minY) {
    const span = Math.max(maxX - minX + 1, maxY - minY + 1)
    const pad = Math.round(span * 0.04)
    sx = Math.max(0, minX - pad)
    sy = Math.max(0, minY - pad)
    sw = Math.min(workW - sx, maxX - minX + 1 + pad * 2)
    sh = Math.min(workH - sy, maxY - minY + 1 + pad * 2)
    trimmed = sw < workW * 0.96 || sh < workH * 0.96
  }

  const dominantHex = computeDominantColor(pixels, workW, workH)

  const outCanvas = document.createElement('canvas')
  outCanvas.width = Math.max(1, sw)
  outCanvas.height = Math.max(1, sh)
  const octx = outCanvas.getContext('2d')!
  octx.clearRect(0, 0, outCanvas.width, outCanvas.height)
  octx.imageSmoothingEnabled = true
  octx.imageSmoothingQuality = 'high'
  octx.drawImage(work, sx, sy, sw, sh, 0, 0, outCanvas.width, outCanvas.height)

  return {
    canvas: outCanvas,
    width: outCanvas.width,
    height: outCanvas.height,
    hasTransparency,
    detectedBg: bgType,
    bgRemoved,
    trimmed,
    dominantHex,
  }
}

/**
 * Validates, optionally removes solid background, trims empty margins,
 * detects dominant chocolate tone, and optimizes an uploaded PNG/JPG/WebP file.
 */
export async function processChocolateImageFile(
  file: File,
  options: CutoutExtractionOptions = {},
): Promise<ProcessedChocolateImageResult> {
  if (!isSupportedChocolateImageFile(file)) {
    throw new Error('Yalnız PNG, JPG və ya WebP formatında şəkil qəbul olunur.')
  }
  if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
    throw new Error('Şəkil faylının ölçüsü maksimum 10 MB ola bilər.')
  }

  const rawDataUrl = await loadFileAsDataUrl(file)
  const img = await loadImage(rawDataUrl)
  const originalWidth = img.naturalWidth
  const originalHeight = img.naturalHeight

  if (originalWidth < 16 || originalHeight < 16) {
    throw new Error('Şəkil ölçüsü çox kiçikdir (minimum 16×16 piksel).')
  }

  const extracted = extractCutoutCanvasFromImage(img, {
    ...options,
    maxDimension: options.maxDimension ?? MAX_OPTIMIZED_DIMENSION_PX,
  })

  const origFmt = getFileFormat(file)
  const usePng = origFmt === 'png' || extracted.hasTransparency || extracted.bgRemoved
  const dataUrl = usePng
    ? extracted.canvas.toDataURL('image/png')
    : extracted.canvas.toDataURL('image/webp', 0.9)

  return {
    dataUrl,
    format: usePng ? 'png' : 'webp',
    width: extracted.width,
    height: extracted.height,
    originalWidth,
    originalHeight,
    hasTransparency: extracted.hasTransparency,
    detectedBg: extracted.detectedBg,
    bgRemoved: extracted.bgRemoved,
    trimmed: extracted.trimmed,
    dominantHex: extracted.dominantHex,
    sizeBytes: estimateDataUrlBytes(dataUrl),
  }
}

/** Backward-compatible alias */
export const processChocolatePngFile = processChocolateImageFile

// ── IndexedDB Persistence Layer ──────────────────────────────────────────────
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB mövcud deyil'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB açılmadı'))
  })
}

export async function loadChocolatesCatalog(): Promise<ChocolateOption[] | null> {
  try {
    const db = await openDb()
    const v2Result = await new Promise<ChocolateOption[] | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(CHOCOLATES_KEY)
      req.onsuccess = () => {
        const val = req.result
        resolve(Array.isArray(val) ? (val as ChocolateOption[]) : null)
      }
      req.onerror = () => reject(req.error)
    })

    if (v2Result && v2Result.length > 0) {
      db.close()
      return v2Result
    }

    // One-time seamless migration from legacy v1 key: keep custom admin uploads,
    // replace outdated generic demo chocolates with the new src/assets/ catalog.
    const legacy = await new Promise<ChocolateOption[] | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(LEGACY_CHOCOLATES_KEY)
      req.onsuccess = () => {
        const val = req.result
        resolve(Array.isArray(val) ? (val as ChocolateOption[]) : null)
      }
      req.onerror = () => resolve(null)
    })
    db.close()

    if (legacy) {
      const customOnly = legacy.filter((item) => item && item.isDemo === false)
      if (customOnly.length > 0) {
        const upgradedCustom = customOnly.map((c) => ({
          ...c,
          renderMode: c.renderMode ?? 'auto-3d',
        }))
        const merged = [...upgradedCustom, ...ASSET_CHOCOLATES.map((c) => ({ ...c }))]
        await saveChocolatesCatalog(merged)
        return merged
      }
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as ChocolateOption[]) : null
  } catch {
    return null
  }
}

export async function saveChocolatesCatalog(items: ChocolateOption[]): Promise<void> {
  const plain: ChocolateOption[] = items.map((item) => ({ ...item }))

  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.put(plain, CHOCOLATES_KEY)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
    db.close()
    return
  } catch {
    // Fallback to localStorage when IndexedDB is unavailable
  }

  try {
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(plain))
  } catch {
    // Ignore quota errors gracefully; in-memory state stays updated
  }
}

export async function clearPersistedChocolatesCatalog(): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.delete(CHOCOLATES_KEY)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
    db.close()
  } catch {
    // ignore
  }

  try {
    localStorage.removeItem(FALLBACK_STORAGE_KEY)
  } catch {
    // ignore
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function createChocolateSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/ə/g, 'e')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
  const suffix = Math.random().toString(36).slice(2, 7)
  return base ? `${base}-${suffix}` : `choc-${suffix}`
}
