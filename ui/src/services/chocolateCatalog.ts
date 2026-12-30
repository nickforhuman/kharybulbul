import type { ChocolateOption } from '@/types/box'

/**
 * Admin-panel chocolate catalog persistence & PNG processing helpers.
 *
 * Currently stores custom/edited chocolate records in IndexedDB so large
 * transparent PNG images persist cleanly across reloads without hitting the
 * ~5 MB localStorage quota. To connect a real backend API later, replace the
 * load/save functions below with your REST/GraphQL calls.
 */

const DB_NAME = 'kharybulbul-admin-db'
const DB_VERSION = 1
const STORE_NAME = 'catalog'
const CHOCOLATES_KEY = 'chocolates'
const FALLBACK_STORAGE_KEY = 'kharybulbul-chocolates-v1'

export const MAX_PNG_FILE_SIZE_BYTES = 8 * 1024 * 1024 // 8 MB
export const MAX_OPTIMIZED_DIMENSION_PX = 768

export interface ProcessedPngResult {
  dataUrl: string
  width: number
  height: number
  originalWidth: number
  originalHeight: number
  hasTransparency: boolean
  trimmed: boolean
  sizeBytes: number
}

/**
 * Returns true when a chocolate option should be displayed using its PNG
 * silhouette instead of circular studio-photo cropping.
 */
export function isPngCutoutChocolate(ch: ChocolateOption): boolean {
  if (ch.renderMode === 'png-cutout') return true
  if (ch.renderMode === 'dome') return false
  if (ch.hasTransparency) return true
  if (ch.imageFormat === 'png') return true
  const url = ch.imageUrl.toLowerCase()
  return url.startsWith('data:image/png') || /\.png(\?|#|$)/.test(url)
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
    ch.imageScale ?? '',
    ch.imageFilter ?? '',
    ch.accentHex,
  ].join('|')
}

export function isPngFile(file: File): boolean {
  if (file.type === 'image/png') return true
  return /\.png$/i.test(file.name)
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
    img.onerror = () => reject(new Error('PNG şəkli yüklənmədi.'))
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

/**
 * Validates, inspects transparency, optionally trims excess empty transparent
 * borders, and resizes a PNG file while keeping its full alpha channel intact.
 */
export async function processChocolatePngFile(
  file: File,
  options: { trimTransparentPadding?: boolean } = {},
): Promise<ProcessedPngResult> {
  if (!isPngFile(file)) {
    throw new Error('Yalnız PNG (.png) formatında şəkil qəbul olunur.')
  }
  if (file.size > MAX_PNG_FILE_SIZE_BYTES) {
    throw new Error('PNG faylının ölçüsü maksimum 8 MB ola bilər.')
  }

  const rawDataUrl = await loadFileAsDataUrl(file)
  const img = await loadImage(rawDataUrl)
  const originalWidth = img.naturalWidth
  const originalHeight = img.naturalHeight

  if (originalWidth < 16 || originalHeight < 16) {
    throw new Error('Şəkil ölçüsü çox kiçikdir (minimum 16×16 piksel).')
  }

  // Draw to offscreen canvas for alpha inspection & optional trim
  const work = document.createElement('canvas')
  work.width = originalWidth
  work.height = originalHeight
  const wctx = work.getContext('2d')
  if (!wctx) {
    throw new Error('Şəkil emalı üçün canvas dəstəklənmir.')
  }
  wctx.drawImage(img, 0, 0)

  const pixels = wctx.getImageData(0, 0, originalWidth, originalHeight).data
  let minX = originalWidth
  let minY = originalHeight
  let maxX = -1
  let maxY = -1
  let transparentPixels = 0

  for (let y = 0; y < originalHeight; y++) {
    for (let x = 0; x < originalWidth; x++) {
      const alpha = pixels[(y * originalWidth + x) * 4 + 3] ?? 255
      if (alpha < 245) transparentPixels++
      if (alpha > 12) {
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
  let sw = originalWidth
  let sh = originalHeight
  let trimmed = false

  if (options.trimTransparentPadding !== false && hasTransparency && maxX >= minX && maxY >= minY) {
    const pad = Math.round(Math.max(maxX - minX + 1, maxY - minY + 1) * 0.04)
    sx = Math.max(0, minX - pad)
    sy = Math.max(0, minY - pad)
    sw = Math.min(originalWidth - sx, maxX - minX + 1 + pad * 2)
    sh = Math.min(originalHeight - sy, maxY - minY + 1 + pad * 2)
    trimmed = sw < originalWidth * 0.96 || sh < originalHeight * 0.96
  }

  const maxSide = Math.max(sw, sh)
  const scale = maxSide > MAX_OPTIMIZED_DIMENSION_PX ? MAX_OPTIMIZED_DIMENSION_PX / maxSide : 1
  const outW = Math.max(1, Math.round(sw * scale))
  const outH = Math.max(1, Math.round(sh * scale))

  const outCanvas = document.createElement('canvas')
  outCanvas.width = outW
  outCanvas.height = outH
  const octx = outCanvas.getContext('2d')
  if (!octx) {
    throw new Error('PNG çıxış canvas yaradılmadı.')
  }
  octx.clearRect(0, 0, outW, outH)
  octx.imageSmoothingEnabled = true
  octx.imageSmoothingQuality = 'high'
  octx.drawImage(work, sx, sy, sw, sh, 0, 0, outW, outH)

  const dataUrl = outCanvas.toDataURL('image/png')

  return {
    dataUrl,
    width: outW,
    height: outH,
    originalWidth,
    originalHeight,
    hasTransparency,
    trimmed,
    sizeBytes: estimateDataUrlBytes(dataUrl),
  }
}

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
    const result = await new Promise<ChocolateOption[] | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(CHOCOLATES_KEY)
      req.onsuccess = () => {
        const val = req.result
        resolve(Array.isArray(val) ? (val as ChocolateOption[]) : null)
      }
      req.onerror = () => reject(req.error)
    })
    db.close()
    if (result) return result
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
