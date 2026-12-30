import type { ReadyBoxSet } from '@/types/box'

/**
 * Admin-panel ready-made gift box set persistence & image optimization helpers.
 *
 * Uses the same IndexedDB database (`kharybulbul-admin-db`) and object store
 * (`catalog`) as `chocolateCatalog.ts`, stored under its own key so large
 * uploaded set images persist cleanly across reloads.
 * To connect a real backend API later, replace load/save/clear with REST/GraphQL calls.
 */

const DB_NAME = 'kharybulbul-admin-db'
const DB_VERSION = 1
const STORE_NAME = 'catalog'
const READY_SETS_KEY = 'ready-box-sets-v2'
const FALLBACK_STORAGE_KEY = 'kharybulbul-ready-sets-v2'

export const MAX_SET_IMAGE_SIZE_BYTES = 8 * 1024 * 1024 // 8 MB
export const MAX_SET_IMAGE_DIMENSION_PX = 1024

export interface ProcessedSetImageResult {
  dataUrl: string
  width: number
  height: number
  sizeBytes: number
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
 * Validates and optimizes a ready-made set image (PNG/JPG/WebP) so it loads fast
 * on the client side and stores reliably in IndexedDB.
 */
export async function processReadySetImageFile(
  file: File,
): Promise<ProcessedSetImageResult> {
  const isImage =
    file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name)
  if (!isImage) {
    throw new Error('Yalnız şəkil faylları (PNG, JPG, WebP) qəbul olunur.')
  }
  if (file.size > MAX_SET_IMAGE_SIZE_BYTES) {
    throw new Error('Şəkil ölçüsü maksimum 8 MB ola bilər.')
  }

  const rawDataUrl = await loadFileAsDataUrl(file)
  const img = await loadImage(rawDataUrl)

  if (img.naturalWidth < 32 || img.naturalHeight < 32) {
    throw new Error('Şəkil ölçüsü çox kiçikdir (minimum 32×32 piksel).')
  }

  const maxSide = Math.max(img.naturalWidth, img.naturalHeight)
  const scale = maxSide > MAX_SET_IMAGE_DIMENSION_PX ? MAX_SET_IMAGE_DIMENSION_PX / maxSide : 1
  const outW = Math.max(1, Math.round(img.naturalWidth * scale))
  const outH = Math.max(1, Math.round(img.naturalHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Şəkil emalı üçün canvas dəstəklənmir.')
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, outW, outH)

  const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const dataUrl = mime === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.88)

  return {
    dataUrl,
    width: outW,
    height: outH,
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

export async function loadReadySetsCatalog(): Promise<ReadyBoxSet[] | null> {
  try {
    const db = await openDb()
    const result = await new Promise<ReadyBoxSet[] | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(READY_SETS_KEY)
      req.onsuccess = () => {
        const val = req.result
        resolve(Array.isArray(val) ? (val as ReadyBoxSet[]) : null)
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
    return Array.isArray(parsed) ? (parsed as ReadyBoxSet[]) : null
  } catch {
    return null
  }
}

export async function saveReadySetsCatalog(items: ReadyBoxSet[]): Promise<void> {
  const plain: ReadyBoxSet[] = items.map((item) => ({
    ...item,
    chocolateIds: [...item.chocolateIds],
    lidText: item.lidText ? { ...item.lidText } : undefined,
  }))

  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.put(plain, READY_SETS_KEY)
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

export async function clearPersistedReadySetsCatalog(): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.delete(READY_SETS_KEY)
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

export function createReadySetSlug(name: string): string {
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
  return base ? `set-${base}-${suffix}` : `set-${suffix}`
}
