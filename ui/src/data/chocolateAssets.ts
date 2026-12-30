import type { ChocolateOption } from '@/types/box'

/**
 * Dynamically discovers every chocolate image placed in:
 *  - `src/assets/transparent/*.png` (preferred — native transparent background)
 *  - `src/assets/chocolate/*.{jpg,jpeg,png,webp}` (studio photos — auto BG removal for 3D)
 *
 * Adding a new image to either folder automatically exposes it in the catalog
 * and auto-generates a volumetric 3D model from it.
 */
const transparentModules = import.meta.glob('@/assets/transparent/*.{png,PNG,webp,WEBP}', {
  eager: true,
  import: 'default',
}) as Record<string, string>

const studioModules = import.meta.glob(
  '@/assets/chocolate/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  {
    eager: true,
    import: 'default',
  },
) as Record<string, string>

function normalizeName(raw: string): string {
  return raw.normalize('NFC')
}

function cleanBaseKey(filename: string): string {
  return normalizeName(filename)
    .replace(/-Photoroom/gi, '')
    .replace(/\.jpg\.jpeg$/i, '')
    .replace(/\.(jpg|jpeg|png|webp)$/i, '')
    .trim()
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
}

function humanizeFilename(filename: string): string {
  const cleaned = normalizeName(filename)
    .replace(/-Photoroom/gi, '')
    .replace(/\.jpg\.jpeg$/i, '')
    .replace(/\.(jpg|jpeg|png|webp)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
  if (!cleaned) return 'Əl İşi Şokolad'
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

function detectFormat(filename: string): 'png' | 'jpg' | 'webp' {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.png')) return 'png'
  if (lower.endsWith('.webp')) return 'webp'
  return 'jpg'
}

type AssetMetaPreset = Omit<ChocolateOption, 'id' | 'imageUrl' | 'imageFormat' | 'hasTransparency'>

const ASSET_PRESETS: Record<string, AssetMetaPreset> = {
  'balli-sokolad': {
    name: 'Ballı Şokolad',
    flavorNotes: 'Təbii dağ balı, zərif sarı şokolad və südlü arı fiquru',
    category: 'milk',
    weightGrams: 18,
    price: 4.5,
    renderMode: 'auto-3d',
    finish: 'glossy',
    thickness: 0.56,
    reliefStrength: 0.72,
    bevel: 0.48,
    bgRemoval: 'none',
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#b89420',
    ingredients: 'Ağ və südlü şokolad, təbii bal, kakao yağı, krem',
    isActive: true,
    isDemo: true,
  },
  buta: {
    name: 'Buta Püstəli',
    flavorNotes: 'Qırmızı məxməri şokolad qabığında zəngin yaşıl püstə kremi',
    category: 'nut',
    weightGrams: 19,
    price: 4.8,
    renderMode: 'auto-3d',
    finish: 'glossy',
    thickness: 0.54,
    reliefStrength: 0.78,
    bevel: 0.5,
    bgRemoval: 'none',
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#8d1828',
    ingredients: 'Tünd və ağ şokolad, Antep püstəsi pastası, kakao yağı, təbii rəng',
    isActive: true,
    isDemo: true,
  },
  fistiqli: {
    name: 'Fıstıqlı Kvadrat',
    flavorNotes: 'Bitter şokolad fincanında xırçıldayan doğranmış püstə içliyi',
    category: 'nut',
    weightGrams: 17,
    price: 4.2,
    renderMode: 'auto-3d',
    finish: 'nutty',
    thickness: 0.56,
    reliefStrength: 0.65,
    bevel: 0.42,
    bgRemoval: 'none',
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#4b3423',
    ingredients: 'Tünd şokolad (64%), qovrulmuş püstə, kakao yağı, püstə kremi',
    isActive: true,
    isDemo: true,
  },
  'sokolad-5': {
    name: 'Xarı Naxışlı',
    flavorNotes: 'Milli naxışlı qırmızı-tünd şokolad və vanilli krem qanaşı',
    category: 'white',
    weightGrams: 18,
    price: 4.6,
    renderMode: 'auto-3d',
    finish: 'glossy',
    thickness: 0.54,
    reliefStrength: 0.82,
    bevel: 0.46,
    bgRemoval: 'none',
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#6c1f25',
    ingredients: 'Tünd və ağ şokolad, təbii vanil, krem, kakao yağı',
    isActive: true,
    isDemo: true,
  },
  'fistiqli-2': {
    name: 'Fıstıqlı & Giləmeyvəli',
    flavorNotes: 'Bitter şokolad üzərində qovrulmuş püstə və qurudulmuş albalı',
    category: 'fruit',
    weightGrams: 19,
    price: 4.6,
    renderMode: 'auto-3d',
    finish: 'nutty',
    thickness: 0.52,
    reliefStrength: 0.72,
    bevel: 0.44,
    bgRemoval: 'dark',
    bgThreshold: 26,
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#3f291d',
    ingredients: 'Tünd şokolad (70%), bütöv püstə, qurudulmuş albalı, kakao yağı',
    isActive: true,
    isDemo: true,
  },
  karamelli: {
    name: 'Karamelli Ürək',
    flavorNotes: 'İpək südlü şokolad qabığında qızılı karamel və qoz praline',
    category: 'milk',
    weightGrams: 17,
    price: 4.0,
    renderMode: 'auto-3d',
    finish: 'glossy',
    thickness: 0.54,
    reliefStrength: 0.68,
    bevel: 0.65,
    bgRemoval: 'light',
    bgThreshold: 44,
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#8d532d',
    ingredients: 'Südlü şokolad, duzlu karamel, qovrulmuş qoz, krem',
    isActive: true,
    isDemo: true,
  },
  'karamelli-portagal': {
    name: 'Karamelli Portağal',
    flavorNotes: 'Şəkərlənmiş portağal dilimi və sitruslu karamel qanaşı',
    category: 'fruit',
    weightGrams: 18,
    price: 4.4,
    renderMode: 'auto-3d',
    finish: 'glossy',
    thickness: 0.55,
    reliefStrength: 0.76,
    bevel: 0.48,
    bgRemoval: 'dark',
    bgThreshold: 24,
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#6c3e20',
    ingredients: 'Südlü və tünd şokolad, portağal qabığı konfiti, karamel',
    isActive: true,
    isDemo: true,
  },
  kepenek: {
    name: 'Kəpənək',
    flavorNotes: 'Firuzəyi və çəhrayı mərmər naxışlı ağ şokolad assortisi',
    category: 'white',
    weightGrams: 16,
    price: 4.3,
    renderMode: 'auto-3d',
    finish: 'glossy',
    thickness: 0.52,
    reliefStrength: 0.8,
    bevel: 0.55,
    bgRemoval: 'dark',
    bgThreshold: 26,
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#2e8d9e',
    ingredients: 'Ağ Belçika şokoladı, moruq notu, vanil, təbii rəng',
    isActive: true,
    isDemo: true,
  },
  kofeli: {
    name: 'Kofeli Espresso',
    flavorNotes: 'Südlü şokolad kubunda qovrulmuş espresso qəhvə dənəsi və qanaş',
    category: 'dark',
    weightGrams: 16,
    price: 3.9,
    renderMode: 'auto-3d',
    finish: 'glossy',
    thickness: 0.56,
    reliefStrength: 0.74,
    bevel: 0.4,
    bgRemoval: 'light',
    bgThreshold: 42,
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#6c422a',
    ingredients: 'Südlü və bitter şokolad, arabika espresso ekstraktı, qəhvə dənəsi',
    isActive: true,
    isDemo: true,
  },
  konyakli: {
    name: 'Konyaklı',
    flavorNotes: 'Zümrüdü-sarı mərmər qabıqda klassik konyak aromalı qanaş',
    category: 'dark',
    weightGrams: 17,
    price: 4.7,
    renderMode: 'auto-3d',
    finish: 'glossy',
    thickness: 0.56,
    reliefStrength: 0.76,
    bevel: 0.62,
    bgRemoval: 'dark',
    bgThreshold: 24,
    baseShape: 'auto',
    imageScale: 1.0,
    accentHex: '#2e9e7e',
    ingredients: 'Tünd və ağ şokolad, konyak aromatı, krem, kakao yağı',
    isActive: true,
    isDemo: true,
  },
}

const PREFERRED_ORDER = [
  'buta',
  'balli-sokolad',
  'fistiqli',
  'sokolad-5',
  'fistiqli-2',
  'karamelli-portagal',
  'karamelli',
  'kofeli',
  'kepenek',
  'konyakli',
]

function buildCatalogFromAssets(): ChocolateOption[] {
  const byKey = new Map<string, ChocolateOption>()

  // 1) Transparent PNG cutouts first (highest priority)
  for (const [path, url] of Object.entries(transparentModules)) {
    const filename = path.split('/').pop() ?? ''
    const key = cleanBaseKey(filename)
    if (!key) continue
    const preset = ASSET_PRESETS[key]
    byKey.set(key, {
      id: key,
      name: preset?.name ?? humanizeFilename(filename),
      flavorNotes: preset?.flavorNotes ?? 'Əl işi Belçika şokoladı assortisi',
      category: preset?.category ?? 'milk',
      weightGrams: preset?.weightGrams ?? 17,
      price: preset?.price ?? 4.2,
      imageUrl: url,
      imageFormat: detectFormat(filename),
      hasTransparency: true,
      renderMode: preset?.renderMode ?? 'auto-3d',
      finish: preset?.finish ?? 'glossy',
      thickness: preset?.thickness ?? 0.54,
      reliefStrength: preset?.reliefStrength ?? 0.72,
      bevel: preset?.bevel ?? 0.48,
      bgRemoval: 'none',
      baseShape: preset?.baseShape ?? 'auto',
      imageScale: preset?.imageScale ?? 1.0,
      accentHex: preset?.accentHex ?? '#5c3b28',
      ingredients: preset?.ingredients ?? 'Şokolad, kakao yağı, təbii krem',
      isActive: preset?.isActive ?? true,
      isDemo: true,
    })
  }

  // 2) Studio photos from src/assets/chocolate/ (skip duplicates already in transparent/)
  for (const [path, url] of Object.entries(studioModules)) {
    const filename = path.split('/').pop() ?? ''
    const key = cleanBaseKey(filename)
    if (!key || byKey.has(key)) continue
    const preset = ASSET_PRESETS[key]
    const format = detectFormat(filename)
    byKey.set(key, {
      id: key,
      name: preset?.name ?? humanizeFilename(filename),
      flavorNotes: preset?.flavorNotes ?? 'Əl işi Belçika şokoladı assortisi',
      category: preset?.category ?? 'milk',
      weightGrams: preset?.weightGrams ?? 17,
      price: preset?.price ?? 4.2,
      imageUrl: url,
      imageFormat: format,
      hasTransparency: format === 'png',
      renderMode: preset?.renderMode ?? 'auto-3d',
      finish: preset?.finish ?? 'glossy',
      thickness: preset?.thickness ?? 0.54,
      reliefStrength: preset?.reliefStrength ?? 0.72,
      bevel: preset?.bevel ?? 0.5,
      bgRemoval: preset?.bgRemoval ?? 'auto',
      bgThreshold: preset?.bgThreshold ?? 36,
      baseShape: preset?.baseShape ?? 'auto',
      imageScale: preset?.imageScale ?? 1.0,
      accentHex: preset?.accentHex ?? '#5c3b28',
      ingredients: preset?.ingredients ?? 'Şokolad, kakao yağı, təbii krem',
      isActive: preset?.isActive ?? true,
      isDemo: true,
    })
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const ia = PREFERRED_ORDER.indexOf(a.id)
    const ib = PREFERRED_ORDER.indexOf(b.id)
    if (ia !== -1 && ib !== -1) return ia - ib
    if (ia !== -1) return -1
    if (ib !== -1) return 1
    return a.name.localeCompare(b.name, 'az')
  })
}

export const ASSET_CHOCOLATES: ChocolateOption[] = buildCatalogFromAssets()
