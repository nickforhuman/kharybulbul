import * as THREE from 'three'
import goldFoilUrl from '@/assets/images/textures/gold-foil.jpg'
import linenBaseUrl from '@/assets/images/textures/linen-base.jpg'
import logoUrl from '@/assets/images/logo.jpg'
import { LID_TEXT_COLORS } from '@/config/box.config'
import {
  detectImageTransparency,
  getChocolateVisualKey,
  isPngCutoutChocolate,
} from '@/services/chocolateCatalog'
import type {
  BoxColorOption,
  BoxModelOption,
  ChocolateOption,
  LidTextConfig,
  MusicTrack,
} from '@/types/box'

// ── Shared lightweight image cache ────────────────────────────────────────────
const imageCache = new Map<string, Promise<HTMLImageElement | null>>()

export function loadHtmlImage(url: string): Promise<HTMLImageElement | null> {
  const existing = imageCache.get(url)
  if (existing) return existing
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
  imageCache.set(url, promise)
  return promise
}

// ── Wait for Google Fonts (Great Vibes, Noto Serif) before stamping text ─────
let fontsPromise: Promise<void> | null = null
export function ensureFontsReady(): Promise<void> {
  if (!fontsPromise) {
    fontsPromise =
      typeof document !== 'undefined' && document.fonts
        ? document.fonts.ready.then(() => undefined)
        : Promise.resolve()
  }
  return fontsPromise
}

// ── Logo cutout (removes white backdrop for clean enamel & gold foil stamp) ──
interface ProcessedLogo {
  colorCanvas: HTMLCanvasElement
  silhouetteCanvas: HTMLCanvasElement
}

let cachedLogoPromise: Promise<ProcessedLogo | null> | null = null

export function getProcessedLogo(): Promise<ProcessedLogo | null> {
  if (cachedLogoPromise) return cachedLogoPromise
  cachedLogoPromise = loadHtmlImage(logoUrl).then((img) => {
    if (!img) return null
    const size = 256
    const colorCanvas = document.createElement('canvas')
    colorCanvas.width = size
    colorCanvas.height = size
    const cctx = colorCanvas.getContext('2d')
    if (!cctx) return null
    cctx.drawImage(img, 0, 0, size, size)

    const imgData = cctx.getImageData(0, 0, size, size)
    const d = imgData.data

    const silCanvas = document.createElement('canvas')
    silCanvas.width = size
    silCanvas.height = size
    const sctx = silCanvas.getContext('2d')
    if (!sctx) return null
    const silData = sctx.createImageData(size, size)
    const sd = silData.data

    // Detect & remove white sticker background + soft gray halo
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i]!
      const g = d[i + 1]!
      const b = d[i + 2]!
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      const sat = max === 0 ? 0 : (max - min) / max
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255

      const isBg = lum > 0.9 && sat < 0.12
      const isHalo = lum > 0.78 && sat < 0.15

      if (isBg) {
        d[i + 3] = 0
        sd[i + 3] = 0
      } else if (isHalo) {
        const alpha = Math.max(0, Math.min(1, (0.9 - lum) / 0.12))
        const a255 = Math.round(alpha * 255)
        d[i + 3] = a255
        sd[i] = 255
        sd[i + 1] = 255
        sd[i + 2] = 255
        sd[i + 3] = a255
      } else {
        sd[i] = 255
        sd[i + 1] = 255
        sd[i + 2] = 255
        sd[i + 3] = 255
      }
    }

    cctx.putImageData(imgData, 0, 0)
    sctx.putImageData(silData, 0, 0)

    return { colorCanvas, silhouetteCanvas: silCanvas }
  })
  return cachedLogoPromise
}

// ── Shared deterministic PRNG for organic noise maps ─────────────────────────
function seededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// ── Cached Procedural PBR Maps ───────────────────────────────────────────────
export interface SharedPbrMaps {
  linenBump: THREE.CanvasTexture
  linenRoughness: THREE.CanvasTexture
  velvetBump: THREE.CanvasTexture
  brushedMetalRoughness: THREE.CanvasTexture
  satinRoughness: THREE.CanvasTexture
  goldFoilMap: THREE.Texture | null
  linenBaseImg: HTMLImageElement | null
  goldFoilImg: HTMLImageElement | null
}

let sharedMapsPromise: Promise<SharedPbrMaps> | null = null

function configureRepeatTexture(tex: THREE.CanvasTexture, rx: number, ry: number, isColor = false) {
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(rx, ry)
  tex.anisotropy = 8
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.needsUpdate = true
  return tex
}

function createLinenBumpCanvas(): HTMLCanvasElement {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const rng = seededRandom(42)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = Math.sin((x / size) * Math.PI * 64) * 0.5 + 0.5
      const weft = Math.sin((y / size) * Math.PI * 64) * 0.5 + 0.5
      const weave = ((x + y) & 2) === 0 ? warp * 0.65 + weft * 0.35 : weft * 0.65 + warp * 0.35
      const fiber = rng() * 0.35
      const v = Math.round((weave * 0.58 + fiber * 0.42) * 255)
      const i = (y * size + x) * 4
      img.data[i] = v
      img.data[i + 1] = v
      img.data[i + 2] = v
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

function createVelvetBumpCanvas(): HTMLCanvasElement {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const rng = seededRandom(777)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(90 + rng() * 145)
    img.data[i] = v
    img.data[i + 1] = v
    img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

function createBrushedMetalCanvas(baseValue = 70, variance = 60, seed = 99): HTMLCanvasElement {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = `rgb(${baseValue},${baseValue},${baseValue})`
  ctx.fillRect(0, 0, size, size)
  const rng = seededRandom(seed)
  for (let y = 0; y < size; y++) {
    const shade = Math.max(0, Math.min(255, Math.round(baseValue + (rng() - 0.5) * variance)))
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.65)`
    ctx.fillRect(0, y, size, 1)
  }
  return canvas
}

export function getSharedPbrMaps(): Promise<SharedPbrMaps> {
  if (sharedMapsPromise) return sharedMapsPromise
  sharedMapsPromise = Promise.all([loadHtmlImage(linenBaseUrl), loadHtmlImage(goldFoilUrl)]).then(
    ([linenBaseImg, goldFoilImg]) => {
      const linenBump = configureRepeatTexture(new THREE.CanvasTexture(createLinenBumpCanvas()), 3, 3)
      const linenRoughCanvas = createBrushedMetalCanvas(210, 32, 123)
      const linenRoughness = configureRepeatTexture(new THREE.CanvasTexture(linenRoughCanvas), 2, 2)
      const velvetBump = configureRepeatTexture(new THREE.CanvasTexture(createVelvetBumpCanvas()), 4, 4)
      const brushedMetalRoughness = configureRepeatTexture(
        new THREE.CanvasTexture(createBrushedMetalCanvas(62, 55, 321)),
        2,
        2,
      )
      const satinRoughness = configureRepeatTexture(
        new THREE.CanvasTexture(createBrushedMetalCanvas(78, 36, 555)),
        2,
        2,
      )

      let goldFoilMap: THREE.Texture | null = null
      if (goldFoilImg) {
        const tex = new THREE.Texture(goldFoilImg)
        tex.colorSpace = THREE.SRGBColorSpace
        tex.wrapS = THREE.RepeatWrapping
        tex.wrapT = THREE.RepeatWrapping
        tex.anisotropy = 8
        tex.needsUpdate = true
        goldFoilMap = tex
      }

      return {
        linenBump,
        linenRoughness,
        velvetBump,
        brushedMetalRoughness,
        satinRoughness,
        goldFoilMap,
        linenBaseImg,
        goldFoilImg,
      }
    },
  )
  return sharedMapsPromise
}

// ── Helper: cover/contain image drawing ──────────────────────────────────────
function drawImageFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  fit: 'cover' | 'contain',
) {
  const ir = img.naturalWidth / Math.max(1, img.naturalHeight)
  const dr = dw / Math.max(1, dh)
  if (fit === 'cover') {
    let sx = 0
    let sy = 0
    let sw = img.naturalWidth
    let sh = img.naturalHeight
    if (ir > dr) {
      sw = img.naturalHeight * dr
      sx = (img.naturalWidth - sw) / 2
    } else {
      sh = img.naturalWidth / dr
      sy = (img.naturalHeight - sh) / 2
    }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
  } else {
    let rw = dw
    let rh = dh
    if (ir > dr) {
      rh = dw / ir
    } else {
      rw = dh * ir
    }
    ctx.drawImage(img, dx + (dw - rw) / 2, dy + (dh - rh) / 2, rw, rh)
  }
}

function drawGoldSilhouette(
  ctx: CanvasRenderingContext2D,
  silhouette: HTMLCanvasElement,
  x: number,
  y: number,
  size: number,
  foilHex: string,
  foilHighlight: string,
) {
  const tmp = document.createElement('canvas')
  tmp.width = 256
  tmp.height = 256
  const tctx = tmp.getContext('2d')!
  tctx.drawImage(silhouette, 0, 0, 256, 256)
  tctx.globalCompositeOperation = 'source-in'
  const grad = tctx.createLinearGradient(0, 0, 256, 256)
  grad.addColorStop(0, foilHex)
  grad.addColorStop(0.45, foilHighlight)
  grad.addColorStop(0.68, '#d4af52')
  grad.addColorStop(1, foilHex)
  tctx.fillStyle = grad
  tctx.fillRect(0, 0, 256, 256)
  ctx.drawImage(tmp, x, y, size, size)
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const w of words) {
    const test = current ? `${current} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current)
      current = w
    } else {
      current = test
    }
  }
  if (current) lines.push(current)
  return lines
}

function drawCustomLidTextOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  lidText: LidTextConfig,
  isSlim: boolean,
  hasBackdropImage: boolean,
  foilMaskCtx?: CanvasRenderingContext2D,
) {
  if (
    !lidText.enabled ||
    (!lidText.title.trim() && !lidText.subtitle.trim() && !lidText.dedication.trim())
  ) {
    return
  }

  const colorObj =
    LID_TEXT_COLORS.find((c) => c.id === lidText.colorId) ?? LID_TEXT_COLORS[0]!
  const isGold = lidText.colorId === 'gold'
  const centerX = width / 2

  let baseY = height * 0.5
  if (lidText.position === 'top') baseY = isSlim ? height * 0.24 : height * 0.28
  if (lidText.position === 'bottom') baseY = isSlim ? height * 0.74 : height * 0.72

  const maxW = width * (isSlim ? 0.76 : 0.78)
  const titleSize =
    lidText.fontFamily === 'script'
      ? Math.round(width * (isSlim ? 0.2 : 0.145))
      : lidText.fontFamily === 'sans'
        ? Math.round(width * (isSlim ? 0.088 : 0.068))
        : Math.round(width * (isSlim ? 0.112 : 0.084))

  const titleFont =
    lidText.fontFamily === 'script'
      ? `400 ${titleSize}px "Great Vibes", "Noto Serif", cursive`
      : lidText.fontFamily === 'sans'
        ? `600 ${titleSize}px "Plus Jakarta Sans", "Inter", sans-serif`
        : `600 ${titleSize}px "Noto Serif", Georgia, serif`

  const subSize = Math.round(width * (isSlim ? 0.048 : 0.032))
  const dedSize = Math.round(width * (isSlim ? 0.044 : 0.03))

  // Measure total height so block centers cleanly
  ctx.font = titleFont
  const rawTitle =
    lidText.fontFamily === 'sans'
      ? lidText.title.trim().toUpperCase()
      : lidText.title.trim()
  const titleLines = rawTitle ? wrapTextLines(ctx, rawTitle, maxW) : []
  ctx.font = `italic 400 ${dedSize}px "Noto Serif", Georgia, serif`
  const dedLines = lidText.dedication.trim()
    ? wrapTextLines(ctx, lidText.dedication.trim(), maxW)
    : []

  const totalH =
    (lidText.subtitle.trim() ? subSize * 1.9 : 0) +
    titleLines.length * titleSize * 1.15 +
    (dedLines.length > 0 ? dedSize * 1.2 + dedLines.length * dedSize * 1.35 : 0)

  let y = baseY - totalH / 2

  // Subtle dark scrim on photo backgrounds so gold/ivory text stays razor crisp
  if (hasBackdropImage) {
    const scrimGrad = ctx.createRadialGradient(
      centerX,
      baseY,
      width * 0.06,
      centerX,
      baseY,
      Math.max(width, totalH) * 0.62,
    )
    scrimGrad.addColorStop(0, 'rgba(0,0,0,0.48)')
    scrimGrad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.save()
    ctx.fillStyle = scrimGrad
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  }

  const getFill = (targetCtx: CanvasRenderingContext2D) => {
    if (isGold) {
      const g = targetCtx.createLinearGradient(width * 0.18, baseY - 60, width * 0.82, baseY + 60)
      g.addColorStop(0, '#a87d28')
      g.addColorStop(0.42, '#f0d788')
      g.addColorStop(0.65, '#cfa13c')
      g.addColorStop(1, '#9c7220')
      return g
    }
    return colorObj.hex
  }

  const drawTextBoth = (
    text: string,
    tx: number,
    ty: number,
    font: string,
    letterSpacing?: string,
  ) => {
    ctx.save()
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    if (letterSpacing && 'letterSpacing' in ctx) {
      ;(ctx as unknown as { letterSpacing: string }).letterSpacing = letterSpacing
    }
    ctx.shadowColor = colorObj.id === 'emerald' ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.42)'
    ctx.shadowBlur = 6
    ctx.shadowOffsetY = 2
    ctx.fillStyle = getFill(ctx)
    ctx.fillText(text, tx, ty)
    ctx.restore()

    if (foilMaskCtx && isGold) {
      foilMaskCtx.save()
      foilMaskCtx.font = font
      foilMaskCtx.textAlign = 'center'
      foilMaskCtx.textBaseline = 'top'
      if (letterSpacing && 'letterSpacing' in foilMaskCtx) {
        ;(foilMaskCtx as unknown as { letterSpacing: string }).letterSpacing = letterSpacing
      }
      foilMaskCtx.fillStyle = '#ffffff'
      foilMaskCtx.fillText(text, tx, ty)
      foilMaskCtx.restore()
    }
  }

  if (lidText.subtitle.trim()) {
    drawTextBoth(
      lidText.subtitle.trim().toUpperCase(),
      centerX,
      y,
      `600 ${subSize}px "Plus Jakarta Sans", "Inter", sans-serif`,
      '4px',
    )
    y += subSize * 1.9
  }

  for (const line of titleLines) {
    drawTextBoth(
      line,
      centerX,
      y,
      titleFont,
      lidText.fontFamily === 'sans' ? '6px' : undefined,
    )
    y += titleSize * 1.15
  }

  if (dedLines.length > 0) {
    y += dedSize * 0.45
    const ruleW = width * 0.28
    ctx.save()
    ctx.strokeStyle =
      colorObj.id === 'emerald' ? 'rgba(11,51,40,0.38)' : 'rgba(229,194,102,0.58)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(centerX - ruleW / 2, y)
    ctx.lineTo(centerX + ruleW / 2, y)
    ctx.stroke()
    ctx.restore()
    y += dedSize * 0.65

    for (const line of dedLines) {
      drawTextBoth(
        line,
        centerX,
        y,
        `italic 400 ${dedSize}px "Noto Serif", Georgia, serif`,
      )
      y += dedSize * 1.35
    }
  }
}

// ── 1. Synchronized Foil-Stamped Sleeve Lid Maps (Slim & Square Boxes) ───────
export interface SleeveLidTextures {
  map: THREE.CanvasTexture
  metalnessMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
}

export async function createSleeveLidTextures(
  model: BoxModelOption,
  outerColor: BoxColorOption,
  lidText: LidTextConfig,
): Promise<SleeveLidTextures> {
  await ensureFontsReady()
  const [maps, logo] = await Promise.all([getSharedPbrMaps(), getProcessedLogo()])

  const isSlim = model.boxStyle === 'sliding-slim'
  const W = isSlim ? 512 : 1024
  const H = isSlim ? Math.round(512 * (model.physicalHeightCm / model.physicalWidthCm)) : 1024

  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = W
  colorCanvas.height = H
  const ctx = colorCanvas.getContext('2d')!

  // Foil mask: white = metallic stamped gold foil, black = matte paper
  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = W
  maskCanvas.height = H
  const mctx = maskCanvas.getContext('2d')!
  mctx.fillStyle = '#000000'
  mctx.fillRect(0, 0, W, H)

  // Paper base color or full foil surface
  if (outerColor.finish === 'foil' && maps.goldFoilImg) {
    drawImageFit(ctx, maps.goldFoilImg, 0, 0, W, H, 'cover')
    mctx.fillStyle = '#cccccc'
    mctx.fillRect(0, 0, W, H)
  } else {
    ctx.fillStyle = outerColor.hex
    ctx.fillRect(0, 0, W, H)
    if (maps.linenBaseImg) {
      ctx.save()
      ctx.globalCompositeOperation = 'multiply'
      ctx.globalAlpha = outerColor.finish === 'velvet' ? 0.56 : 0.42
      drawImageFit(ctx, maps.linenBaseImg, 0, 0, W, H, 'cover')
      ctx.restore()
    }
    // Subtle organic paper vignette for realism
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.46, W * 0.15, W * 0.5, H * 0.5, H * 0.72)
    vig.addColorStop(0, 'rgba(255,255,255,0.08)')
    vig.addColorStop(1, 'rgba(0,0,0,0.12)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, W, H)
  }

  // Pick realistic hot-foil stamp palette (matches uploaded photos!)
  const isAzure = outerColor.id === 'sky-azure'
  const isGoldBg = outerColor.finish === 'foil'
  const foilMain = isGoldBg ? '#2e2412' : isAzure ? '#8f661d' : '#c69a32'
  const foilBright = isGoldBg ? '#544120' : isAzure ? '#c89b3b' : '#f2d989'

  // Crisp gold perimeter frame (just like the real photos!)
  const inset = isSlim ? 16 : 22
  const borderW = isSlim ? 11 : 16
  ctx.save()
  const borderGrad = ctx.createLinearGradient(0, 0, W, H)
  borderGrad.addColorStop(0, foilMain)
  borderGrad.addColorStop(0.3, foilBright)
  borderGrad.addColorStop(0.58, foilMain)
  borderGrad.addColorStop(0.82, foilBright)
  borderGrad.addColorStop(1, foilMain)
  ctx.strokeStyle = borderGrad
  ctx.lineWidth = borderW
  ctx.strokeRect(inset + borderW / 2, inset + borderW / 2, W - (inset + borderW / 2) * 2, H - (inset + borderW / 2) * 2)
  ctx.restore()

  mctx.strokeStyle = '#ffffff'
  mctx.lineWidth = borderW
  mctx.strokeRect(inset + borderW / 2, inset + borderW / 2, W - (inset + borderW / 2) * 2, H - (inset + borderW / 2) * 2)

  // Determine whether custom text is active to dim default center logo cleanly
  const hasCustomText =
    lidText.enabled &&
    Boolean(lidText.title.trim() || lidText.subtitle.trim() || lidText.dedication.trim())

  const brandAlpha = hasCustomText ? 0.16 : 1

  ctx.save()
  ctx.globalAlpha = brandAlpha
  mctx.save()
  mctx.globalAlpha = brandAlpha

  const centerX = W / 2
  const logoY = isSlim ? H * 0.17 : H * 0.25
  const logoSize = isSlim ? W * 0.38 : W * 0.22

  if (logo) {
    drawGoldSilhouette(
      ctx,
      logo.silhouetteCanvas,
      centerX - logoSize / 2,
      logoY,
      logoSize,
      foilMain,
      foilBright,
    )
    mctx.drawImage(logo.silhouetteCanvas, centerX - logoSize / 2, logoY, logoSize, logoSize)
  }

  // Script brand name "Xarı Bülbül"
  const scriptSize = isSlim ? Math.round(W * 0.22) : Math.round(W * 0.125)
  const scriptY = logoY + logoSize * 0.96
  const txtGrad = ctx.createLinearGradient(centerX - W * 0.3, scriptY, centerX + W * 0.3, scriptY + scriptSize)
  txtGrad.addColorStop(0, foilMain)
  txtGrad.addColorStop(0.45, foilBright)
  txtGrad.addColorStop(1, foilMain)

  const paintBrandText = (tctx: CanvasRenderingContext2D, isMask: boolean) => {
    tctx.textAlign = 'center'
    tctx.textBaseline = 'top'
    tctx.fillStyle = isMask ? '#ffffff' : txtGrad
    tctx.strokeStyle = isMask ? '#ffffff' : foilMain

    if (!isMask) {
      tctx.shadowColor = 'rgba(0,0,0,0.28)'
      tctx.shadowBlur = 4
      tctx.shadowOffsetY = 2
    }

    // "Xarı Bülbül"
    tctx.font = `400 ${scriptSize}px "Great Vibes", "Noto Serif", cursive`
    tctx.fillText('Xarı Bülbül', centerX, scriptY)

    // Subtitle
    const subY = scriptY + scriptSize * 0.94
    const subPx = isSlim ? Math.round(W * 0.032) : Math.round(W * 0.019)
    tctx.font = `600 ${subPx}px "Noto Serif", Georgia, serif`
    if ('letterSpacing' in tctx) {
      ;(tctx as unknown as { letterSpacing: string }).letterSpacing = isSlim ? '1.5px' : '2.6px'
    }
    tctx.fillText('BOUTIQUE DE CONFISERIES AU CHOCOLAT', centerX, subY)

    // Thin double lines + DEPUIS 2018
    const depY = subY + subPx * 1.9
    const depPx = isSlim ? Math.round(W * 0.028) : Math.round(W * 0.017)
    tctx.font = `600 ${depPx}px "Noto Serif", Georgia, serif`
    tctx.fillText('DEPUIS 2018', centerX, depY)

    const lineW = isSlim ? W * 0.14 : W * 0.095
    const gap = isSlim ? W * 0.17 : W * 0.115
    tctx.lineWidth = isSlim ? 2 : 2.5
    tctx.beginPath()
    tctx.moveTo(centerX - gap - lineW, depY + depPx * 0.45)
    tctx.lineTo(centerX - gap, depY + depPx * 0.45)
    tctx.moveTo(centerX + gap, depY + depPx * 0.45)
    tctx.lineTo(centerX + gap + lineW, depY + depPx * 0.45)
    tctx.stroke()

    // Reset spacing
    if ('letterSpacing' in tctx) {
      ;(tctx as unknown as { letterSpacing: string }).letterSpacing = '0px'
    }

    // "Made in Azerbaijan" stamped rectangular frame
    const badgeW = isSlim ? W * 0.56 : W * 0.31
    const badgeH = isSlim ? W * 0.12 : W * 0.068
    const badgeX = centerX - badgeW / 2
    const badgeY = isSlim ? H * 0.855 : H * 0.78
    tctx.lineWidth = isSlim ? 3 : 4
    tctx.strokeRect(badgeX, badgeY, badgeW, badgeH)

    const badgePx = isSlim ? Math.round(W * 0.052) : Math.round(W * 0.03)
    tctx.font = `500 ${badgePx}px "Noto Serif", Georgia, serif`
    tctx.textBaseline = 'middle'
    tctx.fillText('Made in Azerbaijan', centerX, badgeY + badgeH / 2 + 1)
  }

  paintBrandText(ctx, false)
  paintBrandText(mctx, true)

  ctx.restore()
  mctx.restore()

  // Overlay custom lid text when enabled
  drawCustomLidTextOverlay(ctx, W, H, lidText, isSlim, false, mctx)

  // Derive physically accurate Roughness map from mask:
  // Black paper (0) => rough (0.86), White foil (255) => shiny (0.20)
  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = W
  roughCanvas.height = H
  const rctx = roughCanvas.getContext('2d')!
  rctx.drawImage(maskCanvas, 0, 0)
  const rImg = rctx.getImageData(0, 0, W, H)
  const rd = rImg.data
  const basePaperRough = outerColor.finish === 'foil' ? 78 : outerColor.finish === 'velvet' ? 236 : 216
  for (let i = 0; i < rd.length; i += 4) {
    const f = rd[i]! / 255 // 1 = foil, 0 = paper
    const rv = Math.round(basePaperRough * (1 - f) + 50 * f)
    rd[i] = rv
    rd[i + 1] = rv
    rd[i + 2] = rv
    rd[i + 3] = 255
  }
  rctx.putImageData(rImg, 0, 0)

  // Build bump map combining subtle linen grain + debossed/embossed foil mask
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = W
  bumpCanvas.height = H
  const bctx = bumpCanvas.getContext('2d')!
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, W, H)
  if (maps.linenBaseImg && outerColor.finish !== 'foil') {
    bctx.save()
    bctx.globalAlpha = 0.28
    drawImageFit(bctx, maps.linenBaseImg, 0, 0, W, H, 'cover')
    bctx.restore()
  }
  bctx.save()
  bctx.globalAlpha = 0.55
  bctx.drawImage(maskCanvas, 0, 0)
  bctx.restore()

  const map = new THREE.CanvasTexture(colorCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8

  const metalnessMap = new THREE.CanvasTexture(maskCanvas)
  metalnessMap.colorSpace = THREE.NoColorSpace
  metalnessMap.anisotropy = 8

  const roughnessMap = new THREE.CanvasTexture(roughCanvas)
  roughnessMap.colorSpace = THREE.NoColorSpace
  roughnessMap.anisotropy = 8

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.colorSpace = THREE.NoColorSpace
  bumpMap.anisotropy = 8

  return { map, metalnessMap, roughnessMap, bumpMap }
}

// ── 2. Musical Chest Lid Artwork Texture ─────────────────────────────────────
export async function createChestArtworkTexture(
  coverUrl: string | null,
  outerColor: BoxColorOption,
  coverOpacity: number,
  coverFit: 'cover' | 'contain',
  lidText: LidTextConfig,
): Promise<THREE.CanvasTexture> {
  await ensureFontsReady()
  const [coverImg, logo] = await Promise.all([
    coverUrl ? loadHtmlImage(coverUrl) : Promise.resolve(null),
    getProcessedLogo(),
  ])

  const S = 1024
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')!

  // Clean light frame backing behind cover image
  ctx.fillStyle = coverImg ? '#f4f2ec' : outerColor.hex
  ctx.fillRect(0, 0, S, S)

  if (coverImg) {
    ctx.save()
    ctx.globalAlpha = Math.max(0.25, Math.min(1, coverOpacity / 100))
    drawImageFit(ctx, coverImg, 0, 0, S, S, coverFit)
    ctx.restore()
  } else {
    // Plain recessed satin panel with fine gold border + crest
    ctx.strokeStyle = 'rgba(218,180,92,0.72)'
    ctx.lineWidth = 6
    ctx.strokeRect(58, 58, S - 116, S - 116)
    if (logo) {
      drawGoldSilhouette(ctx, logo.silhouetteCanvas, S / 2 - 120, S / 2 - 165, 240, '#b58b2c', '#f0d786')
    }
    ctx.fillStyle = '#e5c266'
    ctx.textAlign = 'center'
    ctx.font = '400 84px "Great Vibes", "Noto Serif", cursive'
    ctx.fillText('Xarı Bülbül', S / 2, S / 2 + 125)
  }

  // Soft interior shadow right along recessed gold frame edge
  const edgeGrad = ctx.createRadialGradient(S / 2, S / 2, S * 0.36, S / 2, S / 2, S * 0.72)
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)')
  edgeGrad.addColorStop(1, 'rgba(0,0,0,0.22)')
  ctx.fillStyle = edgeGrad
  ctx.fillRect(0, 0, S, S)

  drawCustomLidTextOverlay(ctx, S, S, lidText, false, Boolean(coverImg))

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// ── 3. Musical Chest Inner Velvet Lid Texture (logo + Music Module UI) ───────
export async function createChestInnerLidTexture(
  innerColor: BoxColorOption,
  selectedMusic: MusicTrack | null,
  isPlaying: boolean,
): Promise<THREE.CanvasTexture> {
  await ensureFontsReady()
  const [maps, logo] = await Promise.all([getSharedPbrMaps(), getProcessedLogo()])

  const S = 1024
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = innerColor.hex
  ctx.fillRect(0, 0, S, S)

  if (maps.linenBaseImg && innerColor.finish !== 'foil') {
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.globalAlpha = 0.45
    drawImageFit(ctx, maps.linenBaseImg, 0, 0, S, S, 'cover')
    ctx.restore()
  }

  // Soft spotlight sheen across velvet liner
  const sheen = ctx.createRadialGradient(S * 0.5, S * 0.42, S * 0.08, S * 0.5, S * 0.5, S * 0.68)
  sheen.addColorStop(0, innerColor.isLight ? 'rgba(255,255,255,0.28)' : 'rgba(255,235,190,0.08)')
  sheen.addColorStop(1, 'rgba(0,0,0,0.26)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, S, S)

  // Thin elegant gold inner border
  ctx.strokeStyle = 'rgba(218, 178, 86, 0.55)'
  ctx.lineWidth = 4
  ctx.strokeRect(42, 42, S - 84, S - 84)

  // Colored enamel Xarı Bülbül logo (matches box-musical-chest.jpg!)
  if (logo) {
    ctx.drawImage(logo.colorCanvas, S / 2 - 140, 128, 280, 280)
  }

  const textHex = innerColor.isLight ? '#0b3328' : '#e5c266'
  const subHex = innerColor.isLight ? '#526860' : '#cfb36e'

  ctx.textAlign = 'center'
  ctx.fillStyle = textHex
  ctx.font = '400 124px "Great Vibes", "Noto Serif", cursive'
  ctx.fillText('Xarı Bülbül', S / 2, 496)

  ctx.fillStyle = subHex
  ctx.font = '600 20px "Noto Serif", Georgia, serif'
  if ('letterSpacing' in ctx) {
    ;(ctx as unknown as { letterSpacing: string }).letterSpacing = '3px'
  }
  ctx.fillText('BOUTIQUE DE CONFISERIES AU CHOCOLAT', S / 2, 548)
  ctx.font = '600 18px "Noto Serif", Georgia, serif'
  ctx.fillText('—  DEPUIS 2018  —', S / 2, 586)
  if ('letterSpacing' in ctx) {
    ;(ctx as unknown as { letterSpacing: string }).letterSpacing = '0px'
  }

  // Integrated Music Module Card near bottom of inner lid (raycast target area)
  const cardX = 160
  const cardY = 696
  const cardW = S - 320
  const cardH = 164
  const radius = 26

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(cardX, cardY, cardW, cardH, radius)
  ctx.fillStyle = innerColor.isLight ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.08)'
  ctx.fill()
  ctx.lineWidth = isPlaying ? 5 : 3
  ctx.strokeStyle = isPlaying ? '#f0d788' : 'rgba(218, 178, 86, 0.72)'
  ctx.stroke()
  ctx.restore()

  // Gold circular Play/Pause medallion
  const medX = cardX + 86
  const medY = cardY + cardH / 2
  const medGrad = ctx.createLinearGradient(medX - 44, medY - 44, medX + 44, medY + 44)
  medGrad.addColorStop(0, '#9c7726')
  medGrad.addColorStop(0.5, '#f0d788')
  medGrad.addColorStop(1, '#a9802d')
  ctx.beginPath()
  ctx.arc(medX, medY, 46, 0, Math.PI * 2)
  ctx.fillStyle = medGrad
  ctx.fill()

  // Play triangle or Pause bars
  ctx.fillStyle = '#0b3328'
  if (isPlaying) {
    ctx.fillRect(medX - 13, medY - 17, 9, 34)
    ctx.fillRect(medX + 4, medY - 17, 9, 34)
  } else {
    ctx.beginPath()
    ctx.moveTo(medX - 10, medY - 18)
    ctx.lineTo(medX + 20, medY)
    ctx.lineTo(medX - 10, medY + 18)
    ctx.closePath()
    ctx.fill()
  }

  // Track text inside card
  ctx.textAlign = 'left'
  ctx.fillStyle = innerColor.isLight ? '#8b691f' : '#d9bc72'
  ctx.font = '700 18px "Plus Jakarta Sans", "Inter", sans-serif'
  ctx.fillText(
    selectedMusic ? (isPlaying ? 'SƏSLƏNİR · MUSİQİ MODULU' : 'MUSİQİ MODULU') : 'MUSİQİ ƏLAVƏ ET',
    cardX + 158,
    cardY + 52,
  )

  ctx.fillStyle = innerColor.isLight ? '#0b3328' : '#fbfbf8'
  ctx.font = '600 28px "Plus Jakarta Sans", "Inter", sans-serif'
  const rawTitle = selectedMusic ? selectedMusic.title : 'Seçilməyib'
  const titleStr = rawTitle.length > 26 ? `${rawTitle.slice(0, 25)}…` : rawTitle
  ctx.fillText(titleStr, cardX + 158, cardY + 94)

  ctx.fillStyle = innerColor.isLight ? '#526860' : 'rgba(251,251,248,0.72)'
  ctx.font = '400 21px "Plus Jakarta Sans", "Inter", sans-serif'
  const rawArtist = selectedMusic ? selectedMusic.artist : 'Klikləyib musiqi seçin'
  const artistStr = rawArtist.length > 34 ? `${rawArtist.slice(0, 33)}…` : rawArtist
  ctx.fillText(artistStr, cardX + 158, cardY + 128)

  // Bottom discreet footer (confirms NO card compartment)
  ctx.textAlign = 'center'
  ctx.fillStyle = subHex
  ctx.globalAlpha = 0.72
  ctx.font = '500 18px "Plus Jakarta Sans", "Inter", sans-serif'
  ctx.fillText('22 × 22 × 9 sm  ·  16 şokolad  ·  Kartsız', S / 2, 922)
  ctx.globalAlpha = 1

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// ── 4. Front Brass-Framed Black Plaque for Musical Chest ─────────────────────
export async function createFrontPlaqueTexture(): Promise<THREE.CanvasTexture> {
  await ensureFontsReady()
  const logo = await getProcessedLogo()

  const W = 512
  const H = 256
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#141217'
  ctx.fillRect(0, 0, W, H)

  // Subtle diagonal gloss
  const gloss = ctx.createLinearGradient(0, 0, W, H)
  gloss.addColorStop(0, 'rgba(255,255,255,0.14)')
  gloss.addColorStop(0.5, 'rgba(255,255,255,0.02)')
  gloss.addColorStop(1, 'rgba(0,0,0,0.22)')
  ctx.fillStyle = gloss
  ctx.fillRect(0, 0, W, H)

  if (logo) {
    ctx.drawImage(logo.colorCanvas, W / 2 - 48, 22, 96, 96)
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = '#e5c266'
  ctx.font = '400 72px "Great Vibes", "Noto Serif", cursive'
  ctx.fillText('Xarı Bülbül', W / 2, 186)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// ── 5. Chocolate Macro PBR Material Cache (Dome & Transparent PNG Cutout) ───
const chocolateMatCache = new Map<string, Promise<THREE.MeshPhysicalMaterial>>()
const chocolatePngCache = new Map<string, Promise<PngChocolateTextureBundle>>()

export interface PngChocolateTextureBundle {
  topMaterial: THREE.MeshPhysicalMaterial
  sideMaterial: THREE.MeshPhysicalMaterial
  aspectRatio: number
  isTransparentCutout: boolean
}

function resolveFinishParams(chocolate: ChocolateOption) {
  const finish =
    chocolate.finish ??
    (chocolate.id === 'hazelnut-rocher' || chocolate.id === 'bitter-hazelnut'
      ? 'nutty'
      : chocolate.id === 'raspberry-ruby' || chocolate.id === 'espresso-truffle'
        ? 'glossy'
        : 'matte')

  return {
    bumpScale: finish === 'nutty' ? 0.022 : finish === 'glossy' ? 0.008 : 0.011,
    roughness: finish === 'nutty' ? 0.62 : finish === 'glossy' ? 0.22 : 0.34,
    clearcoat: finish === 'nutty' ? 0.15 : finish === 'glossy' ? 0.92 : 0.65,
    clearcoatRoughness: finish === 'glossy' ? 0.12 : 0.24,
    envMapIntensity: finish === 'glossy' ? 1.25 : 0.85,
  }
}

export function getChocolateMaterial(chocolate: ChocolateOption): Promise<THREE.MeshPhysicalMaterial> {
  const cacheKey = getChocolateVisualKey(chocolate)
  const existing = chocolateMatCache.get(cacheKey)
  if (existing) return existing

  const promise = loadHtmlImage(chocolate.imageUrl).then((img) => {
    const size = 512
    const diffCanvas = document.createElement('canvas')
    diffCanvas.width = size
    diffCanvas.height = size
    const dctx = diffCanvas.getContext('2d')!

    const bumpCanvas = document.createElement('canvas')
    bumpCanvas.width = size
    bumpCanvas.height = size
    const bctx = bumpCanvas.getContext('2d')!

    dctx.fillStyle = chocolate.accentHex
    dctx.fillRect(0, 0, size, size)

    if (img) {
      // Crop tightly around the centered sphere so background stays outside dome edge
      const defaultCrop = isPngCutoutChocolate(chocolate) ? 0.98 : 0.72
      const cropScale = chocolate.imageScale
        ? Math.min(1.0, 1.0 / Math.max(0.5, chocolate.imageScale) + 0.06)
        : defaultCrop
      const srcSize = Math.min(img.naturalWidth, img.naturalHeight) * cropScale
      const sx = (img.naturalWidth - srcSize) / 2
      const sy = (img.naturalHeight - srcSize) / 2

      dctx.save()
      if (chocolate.imageFilter && chocolate.imageFilter !== 'none') {
        dctx.filter = chocolate.imageFilter
      }
      dctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, size, size)
      dctx.restore()

      // Build luminance bump map for hazelnut nuggets, swirls, raspberry flecks
      bctx.drawImage(diffCanvas, 0, 0)
      const imgData = bctx.getImageData(0, 0, size, size)
      const dd = imgData.data
      for (let i = 0; i < dd.length; i += 4) {
        const lum = Math.round(dd[i]! * 0.299 + dd[i + 1]! * 0.587 + dd[i + 2]! * 0.114)
        dd[i] = lum
        dd[i + 1] = lum
        dd[i + 2] = lum
        dd[i + 3] = 255
      }
      bctx.putImageData(imgData, 0, 0)
    }

    const map = new THREE.CanvasTexture(diffCanvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8

    const bumpMap = new THREE.CanvasTexture(bumpCanvas)
    bumpMap.colorSpace = THREE.NoColorSpace
    bumpMap.anisotropy = 8

    const fp = resolveFinishParams(chocolate)

    return new THREE.MeshPhysicalMaterial({
      map,
      bumpMap,
      bumpScale: fp.bumpScale,
      roughness: fp.roughness,
      metalness: 0.02,
      clearcoat: fp.clearcoat,
      clearcoatRoughness: fp.clearcoatRoughness,
      envMapIntensity: fp.envMapIntensity,
    })
  })

  chocolateMatCache.set(cacheKey, promise)
  return promise
}

/**
 * Builds alpha-aware PBR materials for transparent PNG chocolates so any
 * silhouette (round, square, heart, praline, floral) renders cleanly in 3D
 * with solid extruded thickness, luminance bump, specular sheen & real shadow.
 */
export function getPngChocolateMaterials(
  chocolate: ChocolateOption,
): Promise<PngChocolateTextureBundle> {
  const cacheKey = `png:${getChocolateVisualKey(chocolate)}`
  const existing = chocolatePngCache.get(cacheKey)
  if (existing) return existing

  const promise = loadHtmlImage(chocolate.imageUrl).then((img) => {
    const size = 512
    const topCanvas = document.createElement('canvas')
    topCanvas.width = size
    topCanvas.height = size
    const tctx = topCanvas.getContext('2d')!
    tctx.clearRect(0, 0, size, size)

    const sideCanvas = document.createElement('canvas')
    sideCanvas.width = size
    sideCanvas.height = size
    const sctx = sideCanvas.getContext('2d')!
    sctx.clearRect(0, 0, size, size)

    const bumpCanvas = document.createElement('canvas')
    bumpCanvas.width = size
    bumpCanvas.height = size
    const bctx = bumpCanvas.getContext('2d')!
    bctx.fillStyle = '#808080'
    bctx.fillRect(0, 0, size, size)

    let aspectRatio = 1
    let isTransparentCutout = isPngCutoutChocolate(chocolate)

    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      aspectRatio = img.naturalWidth / img.naturalHeight
      if (chocolate.renderMode === 'auto' || !chocolate.renderMode) {
        isTransparentCutout = isTransparentCutout || detectImageTransparency(img)
      }

      // Draw PNG centered while preserving natural aspect ratio (no stretching)
      const padding = size * 0.04
      const avail = size - padding * 2
      let dw = avail
      let dh = avail
      if (aspectRatio > 1) {
        dh = avail / aspectRatio
      } else {
        dw = avail * aspectRatio
      }
      const dx = (size - dw) / 2
      const dy = (size - dh) / 2

      tctx.save()
      if (chocolate.imageFilter && chocolate.imageFilter !== 'none') {
        tctx.filter = chocolate.imageFilter
      }
      tctx.drawImage(img, dx, dy, dw, dh)
      tctx.restore()

      // Side/edge silhouette uses darkened chocolate accent tint with exact alpha mask
      sctx.drawImage(topCanvas, 0, 0)
      sctx.globalCompositeOperation = 'source-atop'
      sctx.fillStyle = 'rgba(24, 14, 10, 0.58)'
      sctx.fillRect(0, 0, size, size)
      sctx.globalCompositeOperation = 'source-over'

      // Luminance bump map for realistic chocolate surface relief
      bctx.drawImage(topCanvas, 0, 0)
      const bData = bctx.getImageData(0, 0, size, size)
      const bd = bData.data
      for (let i = 0; i < bd.length; i += 4) {
        const a = bd[i + 3] ?? 255
        if (a < 20) {
          bd[i] = 128
          bd[i + 1] = 128
          bd[i + 2] = 128
          bd[i + 3] = 255
        } else {
          const lum = Math.round(bd[i]! * 0.299 + bd[i + 1]! * 0.587 + bd[i + 2]! * 0.114)
          bd[i] = lum
          bd[i + 1] = lum
          bd[i + 2] = lum
          bd[i + 3] = 255
        }
      }
      bctx.putImageData(bData, 0, 0)
    }

    const topMap = new THREE.CanvasTexture(topCanvas)
    topMap.colorSpace = THREE.SRGBColorSpace
    topMap.anisotropy = 8

    const sideMap = new THREE.CanvasTexture(sideCanvas)
    sideMap.colorSpace = THREE.SRGBColorSpace
    sideMap.anisotropy = 4

    const bumpMap = new THREE.CanvasTexture(bumpCanvas)
    bumpMap.colorSpace = THREE.NoColorSpace
    bumpMap.anisotropy = 8

    const fp = resolveFinishParams(chocolate)

    const topMaterial = new THREE.MeshPhysicalMaterial({
      map: topMap,
      bumpMap,
      bumpScale: fp.bumpScale * 0.9,
      alphaTest: 0.16,
      transparent: false,
      roughness: fp.roughness,
      metalness: 0.02,
      clearcoat: fp.clearcoat,
      clearcoatRoughness: fp.clearcoatRoughness,
      envMapIntensity: fp.envMapIntensity,
      side: THREE.DoubleSide,
    })

    const sideMaterial = new THREE.MeshPhysicalMaterial({
      map: sideMap,
      alphaTest: 0.18,
      transparent: false,
      roughness: Math.min(0.85, fp.roughness + 0.16),
      metalness: 0.02,
      clearcoat: Math.max(0.08, fp.clearcoat * 0.35),
      envMapIntensity: 0.55,
      side: THREE.DoubleSide,
    })

    return { topMaterial, sideMaterial, aspectRatio, isTransparentCutout }
  })

  chocolatePngCache.set(cacheKey, promise)
  return promise
}

// ── 6. Subtle Studio Concentric Floor Pattern Texture ────────────────────────
export function createStudioFloorTexture(): THREE.CanvasTexture {
  const S = 1024
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')!

  const rad = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.5)
  rad.addColorStop(0, '#fcfbf8')
  rad.addColorStop(0.58, '#f5f2eb')
  rad.addColorStop(1, '#ece7dc')
  ctx.fillStyle = rad
  ctx.fillRect(0, 0, S, S)

  // Architectural luxury gold rings
  ctx.strokeStyle = 'rgba(184, 146, 62, 0.16)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(S / 2, S / 2, 240, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(11, 51, 40, 0.06)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(S / 2, S / 2, 340, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(184, 146, 62, 0.10)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(S / 2, S / 2, 440, 0, Math.PI * 2)
  ctx.stroke()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// ── 7. Helper to create outer body material matching color/finish ────────────
export async function createOuterBodyMaterial(
  color: BoxColorOption,
): Promise<THREE.MeshPhysicalMaterial> {
  const maps = await getSharedPbrMaps()
  if (color.finish === 'foil' && maps.goldFoilMap) {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e2c372'),
      map: maps.goldFoilMap,
      roughnessMap: maps.brushedMetalRoughness,
      metalness: 0.88,
      roughness: 0.28,
      envMapIntensity: 1.25,
    })
  }
  if (color.finish === 'satin') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color.hex),
      roughnessMap: maps.satinRoughness,
      metalness: 0.42,
      roughness: 0.34,
      clearcoat: 0.26,
      clearcoatRoughness: 0.32,
      envMapIntensity: 1.15,
    })
  }
  if (color.finish === 'velvet') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color.hex),
      bumpMap: maps.velvetBump,
      bumpScale: 0.006,
      roughness: 0.94,
      metalness: 0.02,
      sheen: 0.9,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(color.hex).offsetHSL(0, 0, 0.18),
      envMapIntensity: 0.45,
    })
  }
  // Textured bookcloth linen paper (authentic photos 2-5!)
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color.hex),
    bumpMap: maps.linenBump,
    bumpScale: 0.007,
    roughnessMap: maps.linenRoughness,
    roughness: 0.88,
    metalness: 0.03,
    envMapIntensity: 0.55,
  })
}

export async function createInnerMaterial(
  color: BoxColorOption,
): Promise<THREE.MeshPhysicalMaterial> {
  const maps = await getSharedPbrMaps()
  if (color.finish === 'foil' && maps.goldFoilMap) {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e0bc5d'),
      map: maps.goldFoilMap,
      roughnessMap: maps.brushedMetalRoughness,
      metalness: 0.9,
      roughness: 0.24,
      envMapIntensity: 1.35,
    })
  }
  if (color.finish === 'velvet') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color.hex),
      bumpMap: maps.velvetBump,
      bumpScale: 0.007,
      roughness: 0.95,
      metalness: 0.0,
      sheen: 0.85,
      sheenRoughness: 0.75,
      sheenColor: new THREE.Color(color.isLight ? '#ffffff' : '#3a342c'),
      envMapIntensity: 0.4,
    })
  }
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color.hex),
    bumpMap: maps.linenBump,
    bumpScale: 0.005,
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.6,
  })
}

export async function createGoldHardwareMaterial(roughness = 0.2): Promise<THREE.MeshStandardMaterial> {
  const maps = await getSharedPbrMaps()
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dfb958'),
    roughnessMap: maps.brushedMetalRoughness,
    metalness: 0.96,
    roughness,
    envMapIntensity: 1.55,
  })
}
