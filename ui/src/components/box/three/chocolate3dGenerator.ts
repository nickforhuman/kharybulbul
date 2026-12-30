import * as THREE from 'three'
import {
  extractCutoutCanvasFromImage,
  getChocolateVisualKey,
  type DetectedBgType,
} from '@/services/chocolateCatalog'
import type { ChocolateBaseShape, ChocolateOption } from '@/types/box'
import { loadHtmlImage } from './textures'

/**
 * Automatic Image-to-3D Volumetric Chocolate Generator.
 *
 * Converts ANY chocolate photo (transparent PNG or opaque studio JPG/WebP)
 * into a sculpted, solid 3D mesh with:
 *  - Edge-connected flood-fill background cutout (when needed)
 *  - Dilated texture margins (eliminates dark/white fringe halos at UV edges)
 *  - 2-pass distance-transform bevel profile (molded bonbon pillow & wall curvature)
 *  - Luminance-driven top surface relief (engravings, nuts, swirls pop out in 3D)
 *  - Solid extruded molded chocolate side skirt & bottom cap
 *  - Physically based clearcoat/roughness/bump materials matching finish preset
 */

export interface Generated3dStats {
  vertexCount: number
  triangleCount: number
  detectedBg: DetectedBgType
  bgRemoved: boolean
  dominantHex: string
}

export interface GeneratedChocolateAsset {
  topGeometry: THREE.BufferGeometry
  sideGeometry: THREE.BufferGeometry
  topMaterial: THREE.MeshPhysicalMaterial
  sideMaterial: THREE.MeshPhysicalMaterial
  widthRatio: number
  depthRatio: number
  stats: Generated3dStats
}

const GRID = 56
const TEX_SIZE = 512

const assetCache = new Map<string, Promise<GeneratedChocolateAsset>>()

/**
 * Clears any stale cached 3D asset for a chocolate (called when explicitly needed).
 */
export function clearGeneratedChocolateCache() {
  assetCache.clear()
}

function resolveFinishParams(chocolate: ChocolateOption) {
  const finish = chocolate.finish ?? 'glossy'
  return {
    bumpScale: finish === 'nutty' ? 0.022 : finish === 'glossy' ? 0.01 : 0.014,
    roughness: finish === 'nutty' ? 0.56 : finish === 'glossy' ? 0.22 : 0.38,
    clearcoat: finish === 'nutty' ? 0.18 : finish === 'glossy' ? 0.9 : 0.52,
    clearcoatRoughness: finish === 'glossy' ? 0.12 : 0.26,
    envMapIntensity: finish === 'glossy' ? 1.25 : 0.85,
  }
}

/**
 * Expands foreground RGB values into transparent neighbor pixels so WebGL
 * bilinear filtering / mipmaps never bleed black or white seams along edges.
 */
function bleedTransparentPixels(imgData: ImageData, iterations = 4) {
  const { width, height, data } = imgData
  const copy = new Uint8ClampedArray(data)

  for (let pass = 0; pass < iterations; pass++) {
    copy.set(data)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4
        if ((copy[idx + 3] ?? 0) >= 64) continue

        let rSum = 0
        let gSum = 0
        let bSum = 0
        let count = 0

        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy
          if (ny < 0 || ny >= height) continue
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx
            if (nx < 0 || nx >= width) continue
            const nIdx = (ny * width + nx) * 4
            if ((copy[nIdx + 3] ?? 0) >= 64) {
              rSum += copy[nIdx] ?? 0
              gSum += copy[nIdx + 1] ?? 0
              bSum += copy[nIdx + 2] ?? 0
              count++
            }
          }
        }

        if (count > 0) {
          data[idx] = Math.round(rSum / count)
          data[idx + 1] = Math.round(gSum / count)
          data[idx + 2] = Math.round(bSum / count)
          // Mark filled so subsequent dilation passes propagate edge colors outward
          data[idx + 3] = 255
        }
      }
    }
  }
}

/**
 * Optional parametric mold mask when admin overrides silhouette shape.
 */
function isInsideBaseShape(
  nx: number, // -1 .. 1
  ny: number, // -1 .. 1
  shape: ChocolateBaseShape,
): boolean {
  if (shape === 'circle') {
    return nx * nx + ny * ny <= 0.92 * 0.92
  }
  if (shape === 'oval') {
    return (nx / 0.94) ** 2 + (ny / 0.72) ** 2 <= 1
  }
  if (shape === 'rounded-square') {
    const r = 0.24
    const ax = Math.max(0, Math.abs(nx) - (0.86 - r))
    const ay = Math.max(0, Math.abs(ny) - (0.86 - r))
    return ax * ax + ay * ay <= r * r
  }
  return true
}

/**
 * Fast 2-pass Chamfer distance transform returning normalized interior distance [0, 1].
 */
function computeDistanceField(mask: Uint8Array, size: number): Float32Array {
  const total = size * size
  const INF = 1e6
  const dist = new Float32Array(total)

  for (let i = 0; i < total; i++) {
    dist[i] = mask[i] ? INF : 0
  }

  // Forward pass
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      let d = dist[i]!
      if (d === 0) continue
      if (x > 0) d = Math.min(d, dist[i - 1]! + 1)
      if (y > 0) d = Math.min(d, dist[i - size]! + 1)
      if (x > 0 && y > 0) d = Math.min(d, dist[i - size - 1]! + 1.414)
      if (x < size - 1 && y > 0) d = Math.min(d, dist[i - size + 1]! + 1.414)
      dist[i] = d
    }
  }

  // Backward pass
  let maxDist = 1
  for (let y = size - 1; y >= 0; y--) {
    for (let x = size - 1; x >= 0; x--) {
      const i = y * size + x
      let d = dist[i]!
      if (d === 0) continue
      if (x < size - 1) d = Math.min(d, dist[i + 1]! + 1)
      if (y < size - 1) d = Math.min(d, dist[i + size]! + 1)
      if (x < size - 1 && y < size - 1) d = Math.min(d, dist[i + size + 1]! + 1.414)
      if (x > 0 && y < size - 1) d = Math.min(d, dist[i + size - 1]! + 1.414)
      dist[i] = d
      if (d > maxDist) maxDist = d
    }
  }

  // Treat image edges as boundary too for non-transparent square crops
  for (let i = 0; i < total; i++) {
    dist[i] = Math.min(1, dist[i]! / Math.max(3, maxDist * 0.72))
  }

  return dist
}

/**
 * Simple 3x3 box blur on float scalar field for silky organic 3D surface relief.
 */
function blurField(src: Float32Array, mask: Uint8Array, size: number, passes = 2): Float32Array {
  let cur = new Float32Array(src)
  let next = new Float32Array(src.length)

  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x
        if (!mask[i]) {
          next[i] = 0
          continue
        }
        let sum = 0
        let count = 0
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy
          if (ny < 0 || ny >= size) continue
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx
            if (nx < 0 || nx >= size) continue
            const ni = ny * size + nx
            if (mask[ni]) {
              sum += cur[ni]!
              count++
            }
          }
        }
        next[i] = count > 0 ? sum / count : cur[i]!
      }
    }
    const tmp = cur
    cur = next
    next = tmp
  }

  return cur
}

/**
 * Builds cached volumetric 3D BufferGeometries + PBR materials from a chocolate's image.
 */
export function getGeneratedChocolateAsset(
  chocolate: ChocolateOption,
): Promise<GeneratedChocolateAsset> {
  const cacheKey = `auto3d:${getChocolateVisualKey(chocolate)}`
  const existing = assetCache.get(cacheKey)
  if (existing) return existing

  const promise = loadHtmlImage(chocolate.imageUrl).then((img) => {
    // ── 1. Prepare clean cutout canvas (native alpha or edge flood-fill BG removal) ──
    let detectedBg: DetectedBgType = 'transparent'
    let bgRemoved = false
    let dominantHex = chocolate.accentHex || '#5c3b28'

    const texCanvas = document.createElement('canvas')
    texCanvas.width = TEX_SIZE
    texCanvas.height = TEX_SIZE
    const tctx = texCanvas.getContext('2d')!
    tctx.clearRect(0, 0, TEX_SIZE, TEX_SIZE)

    const gridCanvas = document.createElement('canvas')
    gridCanvas.width = GRID
    gridCanvas.height = GRID
    const gctx = gridCanvas.getContext('2d')!
    gctx.clearRect(0, 0, GRID, GRID)

    let drawW = TEX_SIZE * 0.92
    let drawH = TEX_SIZE * 0.92

    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const extracted = extractCutoutCanvasFromImage(img, {
        bgRemoval: chocolate.bgRemoval ?? 'auto',
        bgThreshold: chocolate.bgThreshold,
        trimTransparentPadding: true,
        maxDimension: TEX_SIZE,
      })
      detectedBg = extracted.detectedBg
      bgRemoved = extracted.bgRemoved
      dominantHex = extracted.dominantHex

      const pad = TEX_SIZE * 0.04
      const avail = TEX_SIZE - pad * 2
      const aspect = extracted.width / Math.max(1, extracted.height)
      if (aspect >= 1) {
        drawW = avail
        drawH = avail / aspect
      } else {
        drawH = avail
        drawW = avail * aspect
      }
      const dx = (TEX_SIZE - drawW) / 2
      const dy = (TEX_SIZE - drawH) / 2

      tctx.save()
      if (chocolate.imageFilter && chocolate.imageFilter !== 'none') {
        tctx.filter = chocolate.imageFilter
      }
      tctx.drawImage(extracted.canvas, dx, dy, drawW, drawH)
      tctx.restore()

      // Sample clean mask + luminance at GRID×GRID resolution
      gctx.imageSmoothingEnabled = true
      gctx.imageSmoothingQuality = 'high'
      gctx.drawImage(texCanvas, 0, 0, GRID, GRID)

      // Bleed foreground edge colors into transparent area to prevent dark/white UV fringe
      const texImgData = tctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE)
      bleedTransparentPixels(texImgData, 5)
      tctx.putImageData(texImgData, 0, 0)
    } else {
      // Fallback tinted disc if image failed to load
      tctx.fillStyle = chocolate.accentHex || '#5c3b28'
      tctx.beginPath()
      tctx.arc(TEX_SIZE / 2, TEX_SIZE / 2, TEX_SIZE * 0.42, 0, Math.PI * 2)
      tctx.fill()
      gctx.drawImage(texCanvas, 0, 0, GRID, GRID)
    }

    // ── 2. Build luminance bump map texture ──
    const bumpCanvas = document.createElement('canvas')
    bumpCanvas.width = TEX_SIZE
    bumpCanvas.height = TEX_SIZE
    const bctx = bumpCanvas.getContext('2d')!
    bctx.drawImage(texCanvas, 0, 0)
    const bData = bctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE)
    const bd = bData.data
    for (let i = 0; i < bd.length; i += 4) {
      const lum = Math.round(bd[i]! * 0.299 + bd[i + 1]! * 0.587 + bd[i + 2]! * 0.114)
      bd[i] = lum
      bd[i + 1] = lum
      bd[i + 2] = lum
      bd[i + 3] = 255
    }
    bctx.putImageData(bData, 0, 0)

    // ── 3. Build foreground mask & heightfield from GRID×GRID sample ──
    const gData = gctx.getImageData(0, 0, GRID, GRID).data
    const totalCells = GRID * GRID
    const mask = new Uint8Array(totalCells)
    const lumField = new Float32Array(totalCells)
    const baseShape: ChocolateBaseShape = chocolate.baseShape ?? 'auto'

    let activeMaskCount = 0
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const i = y * GRID + x
        const p = i * 4
        const a = gData[p + 3] ?? 0
        const nx = (x / (GRID - 1)) * 2 - 1
        const ny = (y / (GRID - 1)) * 2 - 1
        const inShape = baseShape === 'auto' ? true : isInsideBaseShape(nx, ny, baseShape)
        const isEdgeBorder = x === 0 || y === 0 || x === GRID - 1 || y === GRID - 1

        if (baseShape !== 'auto') {
          mask[i] = inShape ? 1 : 0
        } else {
          // Force outer 1px border off so opaque full-frame photos still form a closed beveled block
          mask[i] = !isEdgeBorder && a > 42 ? 1 : 0
        }

        if (mask[i]) {
          activeMaskCount++
          const r = gData[p] ?? 128
          const g = gData[p + 1] ?? 128
          const b = gData[p + 2] ?? 128
          lumField[i] = (r * 0.299 + g * 0.587 + b * 0.114) / 255
        }
      }
    }

    // Fallback: if mask ended up tiny, create a smooth rounded square block
    if (activeMaskCount < totalCells * 0.04) {
      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          const nx = (x / (GRID - 1)) * 2 - 1
          const ny = (y / (GRID - 1)) * 2 - 1
          mask[y * GRID + x] = isInsideBaseShape(nx, ny, 'rounded-square') ? 1 : 0
          lumField[y * GRID + x] = 0.5
        }
      }
    }

    // Clean tiny isolated 1-cell specks floating outside main chocolate body
    const cleanedMask = new Uint8Array(mask)
    for (let y = 1; y < GRID - 1; y++) {
      for (let x = 1; x < GRID - 1; x++) {
        const i = y * GRID + x
        const n =
          mask[i - 1]! + mask[i + 1]! + mask[i - GRID]! + mask[i + GRID]!
        if (mask[i] && n === 0) cleanedMask[i] = 0
        if (!mask[i] && n >= 3) cleanedMask[i] = 1
      }
    }

    const distNorm = computeDistanceField(cleanedMask, GRID)
    const smoothLum = blurField(lumField, cleanedMask, GRID, 2)

    const bevel = Math.max(0.1, Math.min(1.0, chocolate.bevel ?? 0.5))
    const reliefStrength = Math.max(0.0, Math.min(1.0, chocolate.reliefStrength ?? 0.72))
    const thickness = Math.max(0.22, Math.min(0.85, chocolate.thickness ?? 0.54))

    // Normalized mesh unit footprint is ~1.0 × 1.0, height scaled by thickness
    const maxHeight = thickness
    const wallBaseFraction = Math.max(0.22, 0.56 - bevel * 0.34)
    const bevelExp = 0.24 + bevel * 0.56

    const heights = new Float32Array(totalCells)
    for (let i = 0; i < totalCells; i++) {
      if (!cleanedMask[i]) {
        heights[i] = 0
        continue
      }
      const d = distNorm[i]!
      const pillow = Math.pow(d, bevelExp)
      const relief = (smoothLum[i]! - 0.5) * reliefStrength * 0.28 * Math.min(1, d * 2.4)
      const hNorm = wallBaseFraction + (1 - wallBaseFraction) * pillow + relief
      heights[i] = Math.max(0.08, Math.min(1.18, hNorm)) * maxHeight
    }

    // Smooth vertex heights slightly so bevel transitions catch soft specular highlights
    const smoothHeights = blurField(heights, cleanedMask, GRID, 1)

    // ── 4. Build Watertight Top Surface + Molded Side Skirt & Bottom Cap ──
    const topPositions: number[] = []
    const topUvs: number[] = []
    const topIndices: number[] = []
    const topVertexMap = new Int32Array(totalCells).fill(-1)

    const getTopVertex = (gx: number, gy: number): number => {
      const cellIdx = gy * GRID + gx
      const existingIdx = topVertexMap[cellIdx]!
      if (existingIdx !== -1) return existingIdx

      const u = gx / (GRID - 1)
      const v = 1 - gy / (GRID - 1)
      const px = u - 0.5
      const pz = gy / (GRID - 1) - 0.5
      const py = smoothHeights[cellIdx]!

      const idx = topPositions.length / 3
      topPositions.push(px, py, pz)
      topUvs.push(u, v)
      topVertexMap[cellIdx] = idx
      return idx
    }

    const qCount = GRID - 1
    const quadFilled = new Uint8Array(qCount * qCount)

    // Mark active quads where all 4 corners belong to the foreground chocolate
    for (let y = 0; y < qCount; y++) {
      for (let x = 0; x < qCount; x++) {
        const a = cleanedMask[y * GRID + x]!
        const b = cleanedMask[y * GRID + x + 1]!
        const c = cleanedMask[(y + 1) * GRID + x]!
        const d = cleanedMask[(y + 1) * GRID + x + 1]!
        if (a && b && c && d) {
          quadFilled[y * qCount + x] = 1
          const va = getTopVertex(x, y)
          const vb = getTopVertex(x + 1, y)
          const vc = getTopVertex(x, y + 1)
          const vd = getTopVertex(x + 1, y + 1)
          // CCW winding facing +Y
          topIndices.push(va, vc, vb)
          topIndices.push(vb, vc, vd)
        }
      }
    }

    // Build side walls & flat bottom cap as a separate clean solid-chocolate geometry
    const sidePositions: number[] = []
    const sideUvs: number[] = []

    const pushWallQuad = (
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number,
    ) => {
      // Top edge (x1,y1,z1)->(x2,y2,z2), Bottom edge at y=0
      sidePositions.push(x1, y1, z1, x1, 0, z1, x2, y2, z2)
      sideUvs.push(0, 1, 0, 0, 1, 1)

      sidePositions.push(x2, y2, z2, x1, 0, z1, x2, 0, z2)
      sideUvs.push(1, 1, 0, 0, 1, 0)
    }

    const posAt = (gx: number, gy: number): [number, number, number] => [
      gx / (GRID - 1) - 0.5,
      smoothHeights[gy * GRID + gx]!,
      gy / (GRID - 1) - 0.5,
    ]

    for (let y = 0; y < qCount; y++) {
      for (let x = 0; x < qCount; x++) {
        if (!quadFilled[y * qCount + x]) continue

        const [ax, ay, az] = posAt(x, y)
        const [bx, by, bz] = posAt(x + 1, y)
        const [cx, cy, cz] = posAt(x, y + 1)
        const [dx, dy, dz] = posAt(x + 1, y + 1)

        // North edge (facing -Z)
        if (y === 0 || !quadFilled[(y - 1) * qCount + x]) {
          pushWallQuad(bx, by, bz, ax, ay, az)
        }
        // South edge (facing +Z)
        if (y === qCount - 1 || !quadFilled[(y + 1) * qCount + x]) {
          pushWallQuad(cx, cy, cz, dx, dy, dz)
        }
        // West edge (facing -X)
        if (x === 0 || !quadFilled[y * qCount + (x - 1)]) {
          pushWallQuad(ax, ay, az, cx, cy, cz)
        }
        // East edge (facing +X)
        if (x === qCount - 1 || !quadFilled[y * qCount + (x + 1)]) {
          pushWallQuad(dx, dy, dz, bx, by, bz)
        }

        // Bottom cap (facing -Y)
        sidePositions.push(ax, 0, az, bx, 0, bz, cx, 0, cz)
        sideUvs.push(0, 0, 1, 0, 0, 1)
        sidePositions.push(bx, 0, bz, dx, 0, dz, cx, 0, cz)
        sideUvs.push(1, 0, 1, 1, 0, 1)
      }
    }

    const topGeometry = new THREE.BufferGeometry()
    topGeometry.setAttribute('position', new THREE.Float32BufferAttribute(topPositions, 3))
    topGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(topUvs, 2))
    topGeometry.setIndex(topIndices)
    topGeometry.computeVertexNormals()

    const sideGeometry = new THREE.BufferGeometry()
    sideGeometry.setAttribute('position', new THREE.Float32BufferAttribute(sidePositions, 3))
    sideGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(sideUvs, 2))
    sideGeometry.computeVertexNormals()

    // ── 5. Physically Based Chocolate Materials ──
    const topMap = new THREE.CanvasTexture(texCanvas)
    topMap.colorSpace = THREE.SRGBColorSpace
    topMap.anisotropy = 8

    const bumpMap = new THREE.CanvasTexture(bumpCanvas)
    bumpMap.colorSpace = THREE.NoColorSpace
    bumpMap.anisotropy = 8

    const fp = resolveFinishParams(chocolate)
    const sideBaseColor = new THREE.Color(chocolate.accentHex || dominantHex).multiplyScalar(0.68)

    const topMaterial = new THREE.MeshPhysicalMaterial({
      map: topMap,
      bumpMap,
      bumpScale: fp.bumpScale,
      roughness: fp.roughness,
      metalness: 0.03,
      clearcoat: fp.clearcoat,
      clearcoatRoughness: fp.clearcoatRoughness,
      envMapIntensity: fp.envMapIntensity,
    })

    const sideMaterial = new THREE.MeshPhysicalMaterial({
      color: sideBaseColor,
      roughness: Math.min(0.82, fp.roughness + 0.14),
      metalness: 0.04,
      clearcoat: Math.max(0.18, fp.clearcoat * 0.55),
      clearcoatRoughness: fp.clearcoatRoughness + 0.08,
      envMapIntensity: fp.envMapIntensity * 0.85,
    })

    topMaterial.userData.sharedChocolate = true
    sideMaterial.userData.sharedChocolate = true
    topGeometry.userData.sharedChocolate = true
    sideGeometry.userData.sharedChocolate = true

    const vertexCount = topPositions.length / 3 + sidePositions.length / 3
    const triangleCount = Math.round(topIndices.length / 3 + sidePositions.length / 9)

    return {
      topGeometry,
      sideGeometry,
      topMaterial,
      sideMaterial,
      widthRatio: drawW / TEX_SIZE,
      depthRatio: drawH / TEX_SIZE,
      stats: {
        vertexCount,
        triangleCount,
        detectedBg,
        bgRemoved,
        dominantHex,
      },
    }
  })

  assetCache.set(cacheKey, promise)
  return promise
}

/**
 * Generates an uncached live preview asset for the Admin Panel 3D viewer.
 * Caller is responsible for disposing returned geometries & materials.
 */
export async function generatePreviewChocolateAsset(
  chocolate: ChocolateOption,
): Promise<GeneratedChocolateAsset> {
  const cacheKey = `auto3d:${getChocolateVisualKey(chocolate)}`
  assetCache.delete(cacheKey)
  const asset = await getGeneratedChocolateAsset(chocolate)
  assetCache.delete(cacheKey)
  return asset
}

/**
 * Convenience helper: returns a ready-to-add Three.js Group containing the
 * auto-generated sculpted 3D chocolate mesh positioned cleanly in a box cavity.
 */
export async function buildGenerated3dChocolate(
  chocolate: ChocolateOption,
  targetRadius: number,
): Promise<{ group: THREE.Group; stats: Generated3dStats }> {
  const asset = await getGeneratedChocolateAsset(chocolate)
  const group = new THREE.Group()

  const userScale = Math.max(0.65, Math.min(1.45, chocolate.imageScale ?? 1.0))
  const footprint = targetRadius * 1.82 * userScale

  const inner = new THREE.Group()
  const topMesh = new THREE.Mesh(asset.topGeometry, asset.topMaterial)
  topMesh.castShadow = true
  topMesh.receiveShadow = true

  const sideMesh = new THREE.Mesh(asset.sideGeometry, asset.sideMaterial)
  sideMesh.castShadow = true
  sideMesh.receiveShadow = true

  inner.add(sideMesh)
  inner.add(topMesh)
  inner.scale.set(footprint, footprint * 0.92, footprint)

  // Center vertically sitting snugly on cavity floor
  group.add(inner)
  return { group, stats: asset.stats }
}
