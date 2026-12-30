import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {
  BoxColorOption,
  BoxModelOption,
  ChocolateOption,
  LidTextConfig,
  MusicTrack,
} from '@/types/box'
import {
  getChocolateVisualKey,
  isAuto3dChocolate,
  isPngCutoutChocolate,
} from '@/services/chocolateCatalog'
import { buildGenerated3dChocolate } from './chocolate3dGenerator'
import {
  createChestArtworkTexture,
  createChestInnerLidTexture,
  createFrontPlaqueTexture,
  createGoldHardwareMaterial,
  createInnerMaterial,
  createOuterBodyMaterial,
  createSleeveLidTextures,
  getChocolateMaterial,
  getPngChocolateMaterials,
} from './textures'

export interface SlotHandle {
  index: number
  hitMesh: THREE.Mesh
  anchor: THREE.Group
  highlightRing: THREE.Mesh
  radius: number
  chocolateId: string | null
  chocolateSignature: string | null
  chocolateMesh: THREE.Group | null
}

export interface BuiltBoxScene {
  root: THREE.Group
  modelId: string
  style: BoxModelOption['boxStyle']
  /** Target pivot animated when opening/closing */
  lidPivot?: THREE.Group
  trayPivot?: THREE.Group
  /** Slide axis offset when open */
  openSlideOffset?: THREE.Vector3
  /** Open angle in radians (negative tilts lid backwards) */
  openLidAngle?: number
  /** Updatable material references */
  outerMaterials: THREE.MeshPhysicalMaterial[]
  innerMaterials: THREE.MeshPhysicalMaterial[]
  sleeveLidMesh?: THREE.Mesh
  chestArtworkMesh?: THREE.Mesh
  chestInnerLidMesh?: THREE.Mesh
  musicHitMesh?: THREE.Mesh
  lidClickMeshes: THREE.Object3D[]
  slots: SlotHandle[]
  /** World bounding dimensions for smart camera framing */
  closedSize: THREE.Vector3
  openSize: THREE.Vector3
  dispose: () => void
  updateOuterColor: (color: BoxColorOption, model: BoxModelOption, lidText: LidTextConfig) => Promise<void>
  updateInnerColor: (
    color: BoxColorOption,
    model: BoxModelOption,
    selectedMusic: MusicTrack | null,
    isPlaying: boolean,
  ) => Promise<void>
  updateLidArtwork: (
    coverUrl: string | null,
    outerColor: BoxColorOption,
    coverOpacity: number,
    coverFit: 'cover' | 'contain',
    lidText: LidTextConfig,
  ) => Promise<void>
  updateSleeveLid: (
    model: BoxModelOption,
    outerColor: BoxColorOption,
    lidText: LidTextConfig,
  ) => Promise<void>
  updateChestInnerLid: (
    innerColor: BoxColorOption,
    selectedMusic: MusicTrack | null,
    isPlaying: boolean,
  ) => Promise<void>
  syncChocolates: (
    slotIds: Array<string | null>,
    catalog: ChocolateOption[],
    animateSlotIndex?: number | null,
  ) => Promise<void>
}

// ── Shared Top-Down Planar UV Chocolate Dome Geometry ────────────────────────
function createPlanarUvDomeGeometry(
  radius: number,
  height: number,
  profile: 'rocher' | 'ganache' | 'truffle',
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = []
  const steps = 18

  if (profile === 'rocher') {
    // Plump rounded truffle ball sitting snugly in cup
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const angle = -Math.PI * 0.24 + t * Math.PI * 0.74
      const r = Math.max(0.001, Math.cos(angle) * radius)
      const y = (Math.sin(angle) + Math.sin(Math.PI * 0.24)) * (height * 0.62)
      pts.push(new THREE.Vector2(r, y))
    }
  } else if (profile === 'ganache') {
    // Sleek smooth glossy bonbon dome
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const angle = t * (Math.PI / 2)
      const r = Math.max(0.001, Math.cos(angle) * radius)
      const y = Math.pow(Math.sin(angle), 0.78) * height
      pts.push(new THREE.Vector2(r, y))
    }
  } else {
    // Soft sculpted swirled truffle dome
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const angle = t * (Math.PI / 2)
      const r = Math.max(0.001, Math.cos(angle) * radius * (1 + 0.03 * Math.sin(t * Math.PI)))
      const y = Math.sin(angle) * height
      pts.push(new THREE.Vector2(r, y))
    }
  }

  const geo = new THREE.LatheGeometry(pts, 40)
  // Planar top-down UVs so macro photo aligns cleanly with zero polar pinching
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    uv.setXY(i, 0.5 + x / (radius * 2.02), 0.5 - z / (radius * 2.02))
  }
  uv.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

// ── Fluted gold paper cup liner sitting beneath chocolates ───────────────────
function createPleatedCupGeometry(outerR: number, bottomR: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(outerR, bottomR, height, 36, 1, true)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const angle = Math.atan2(z, x)
    const isTop = y > 0
    const wave = Math.sin(angle * 24) * (isTop ? outerR * 0.045 : bottomR * 0.018)
    const len = Math.hypot(x, z) || 1
    pos.setX(i, x + (x / len) * wave)
    pos.setZ(i, z + (z / len) * wave)
  }
  geo.computeVertexNormals()
  return geo
}

// ── Helper to build one realistic 3D chocolate mesh group ────────────────────
async function createChocolatePiece(
  chocolate: ChocolateOption,
  slotRadius: number,
  cupMat: THREE.Material,
  withCup: boolean,
): Promise<THREE.Group> {
  const group = new THREE.Group()

  // Automatic Image-to-3D volumetric model mode (default for all assets & admin uploads!)
  if (isAuto3dChocolate(chocolate)) {
    const heightFactor = Math.max(0.22, Math.min(0.85, chocolate.thickness ?? 0.54))
    const { group: generatedGroup } = await buildGenerated3dChocolate(
      chocolate,
      slotRadius * (withCup ? 0.94 : 0.98),
    )

    if (withCup) {
      const cupHeight = Math.max(slotRadius * 0.28, slotRadius * heightFactor * 0.5)
      const cupGeo = createPleatedCupGeometry(
        slotRadius * 0.9,
        slotRadius * 0.7,
        cupHeight,
      )
      const cupMesh = new THREE.Mesh(cupGeo, cupMat)
      cupMesh.position.y = cupHeight / 2 + 0.002
      cupMesh.castShadow = true
      cupMesh.receiveShadow = true
      group.add(cupMesh)
    }

    generatedGroup.position.y = withCup ? 0.032 : 0.01
    // Subtle natural angle variation feels hand-placed in the gift box
    group.add(generatedGroup)
    return group
  }

  // Transparent PNG cutout mode (stacked extruded layers)
  const wantsPng =
    chocolate.renderMode === 'png-cutout' ||
    (chocolate.renderMode !== 'dome' && isPngCutoutChocolate(chocolate))

  if (wantsPng) {
    const bundle = await getPngChocolateMaterials(chocolate)
    // Mark cached materials so box model switches never dispose shared textures
    bundle.topMaterial.userData.sharedChocolate = true
    bundle.sideMaterial.userData.sharedChocolate = true

    const userScale = Math.max(0.65, Math.min(1.45, chocolate.imageScale ?? 1.0))
    const baseSize = slotRadius * (withCup ? 1.68 : 1.78) * userScale
    const heightFactor = Math.max(0.18, Math.min(0.85, chocolate.thickness ?? 0.42))
    const totalHeight = slotRadius * heightFactor

    if (withCup) {
      const cupHeight = Math.max(slotRadius * 0.28, totalHeight * 0.52)
      const cupGeo = createPleatedCupGeometry(
        slotRadius * 0.88,
        slotRadius * 0.68,
        cupHeight,
      )
      const cupMesh = new THREE.Mesh(cupGeo, cupMat)
      cupMesh.position.y = cupHeight / 2 + 0.002
      cupMesh.castShadow = true
      cupMesh.receiveShadow = true
      group.add(cupMesh)
    }

    const baseY = withCup ? 0.032 : 0.008
    const planeGeo = new THREE.PlaneGeometry(baseSize, baseSize)
    // Subtle stacked alpha-cutout layers give realistic 3D thickness from any 360° angle
    const sliceCount = 8
    for (let i = 0; i < sliceCount; i++) {
      const t = i / (sliceCount - 1)
      const isTop = i === sliceCount - 1
      const layerMesh = new THREE.Mesh(
        planeGeo,
        isTop ? bundle.topMaterial : bundle.sideMaterial,
      )
      layerMesh.rotation.x = -Math.PI / 2
      // Slight rounded crown taper on upper slices so edge reads softly sculpted
      const taper = i === 0 ? 0.96 : i >= sliceCount - 2 ? 0.992 : 1.0
      layerMesh.scale.set(taper, taper, 1)
      layerMesh.position.y = baseY + t * totalHeight
      layerMesh.castShadow = isTop || i === 0
      layerMesh.receiveShadow = isTop
      group.add(layerMesh)
    }

    return group
  }

  // Classic circular 3D Dome mode (used for opaque studio JPG photos)
  const shape =
    chocolate.shape ??
    (chocolate.id === 'hazelnut-rocher' || chocolate.id === 'bitter-hazelnut'
      ? 'rocher'
      : chocolate.id === 'raspberry-ruby' || chocolate.id === 'espresso-truffle'
        ? 'ganache'
        : 'truffle')
  const isRocher = shape === 'rocher'
  const isGanache = shape === 'ganache'

  const chRadius = slotRadius * (withCup ? 0.8 : 0.84)
  const chHeight = chRadius * (isRocher ? 1.24 : isGanache ? 0.72 : 0.86)

  if (withCup) {
    const cupHeight = chHeight * 0.56
    const cupGeo = createPleatedCupGeometry(chRadius * 1.12, chRadius * 0.86, cupHeight)
    const cupMesh = new THREE.Mesh(cupGeo, cupMat)
    cupMesh.position.y = cupHeight / 2 + 0.002
    cupMesh.castShadow = true
    cupMesh.receiveShadow = true
    group.add(cupMesh)
  }

  const chMat = await getChocolateMaterial(chocolate)
  chMat.userData.sharedChocolate = true
  const domeGeo = createPlanarUvDomeGeometry(chRadius, chHeight, shape)
  const domeMesh = new THREE.Mesh(domeGeo, chMat)
  domeMesh.position.y = withCup ? 0.025 : 0.005
  domeMesh.castShadow = true
  domeMesh.receiveShadow = true
  // Slight natural rotation angle feels hand-placed
  domeMesh.rotation.y = (chocolate.id.length * 0.9) % (Math.PI * 2)
  group.add(domeMesh)

  return group
}

// ── Shared disposal helper ───────────────────────────────────────────────────
function disposeHierarchy(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry && !obj.geometry.userData?.sharedChocolate) {
        geometries.add(obj.geometry)
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      mats.forEach((m) => {
        if (!m.userData?.sharedChocolate) materials.add(m)
      })
    }
  })
  geometries.forEach((g) => g.dispose())
  materials.forEach((m) => {
    const anyMat = m as THREE.MeshPhysicalMaterial
    anyMat.map?.dispose()
    anyMat.metalnessMap?.dispose()
    anyMat.roughnessMap?.dispose()
    anyMat.bumpMap?.dispose()
    m.dispose()
  })
}

// ── Articulated Brass Hinge Helper ───────────────────────────────────────────
function createBrassHinge(goldMat: THREE.Material, darkMat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  // Hinge barrel cylinder
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.34, 16), goldMat)
  barrel.rotation.z = Math.PI / 2
  barrel.castShadow = true
  g.add(barrel)

  // Knuckle rings
  for (const xOff of [-0.11, 0, 0.11]) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.035, 14), darkMat)
    seg.rotation.z = Math.PI / 2
    seg.position.x = xOff
    g.add(seg)
  }

  // Lower & upper mounting plates
  const plateGeo = new THREE.BoxGeometry(0.34, 0.016, 0.12)
  const lowerPlate = new THREE.Mesh(plateGeo, goldMat)
  lowerPlate.position.set(0, -0.04, 0.055)
  g.add(lowerPlate)

  const upperPlate = new THREE.Mesh(plateGeo, goldMat)
  upperPlate.position.set(0, 0.04, 0.055)
  g.add(upperPlate)

  // Tiny brass screw heads
  const screwGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.012, 10)
  for (const sx of [-0.11, 0.11]) {
    const s1 = new THREE.Mesh(screwGeo, darkMat)
    s1.position.set(sx, -0.04, 0.06)
    s1.rotation.x = Math.PI / 2
    g.add(s1)
    const s2 = new THREE.Mesh(screwGeo, darkMat)
    s2.position.set(sx, 0.04, 0.06)
    s2.rotation.x = Math.PI / 2
    g.add(s2)
  }
  return g
}

// ── Front Brass Clasp Latch Helper ───────────────────────────────────────────
function createBrassClasp(goldMat: THREE.Material, darkMat: THREE.Material): {
  baseCatch: THREE.Group
  lidHook: THREE.Group
} {
  const baseCatch = new THREE.Group()
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.13, 0.022, 2, 0.008), goldMat)
  plate.castShadow = true
  baseCatch.add(plate)
  const catchKnob = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.045, 0.045, 2, 0.01), goldMat)
  catchKnob.position.set(0, 0.015, 0.026)
  baseCatch.add(catchKnob)

  const lidHook = new THREE.Group()
  const hookPlate = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.08, 0.02, 2, 0.006), goldMat)
  hookPlate.castShadow = true
  lidHook.add(hookPlate)
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 18, Math.PI), darkMat)
  bail.rotation.z = Math.PI
  bail.position.set(0, -0.02, 0.022)
  lidHook.add(bail)

  return { baseCatch, lidHook }
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. MUSICAL HINGED CHEST BOX (Faithful to box-musical-chest.jpg, NO card slot!)
// ═════════════════════════════════════════════════════════════════════════════
export async function buildMusicalChest(
  model: BoxModelOption,
  outerColor: BoxColorOption,
  innerColor: BoxColorOption,
  coverUrl: string | null,
  coverOpacity: number,
  coverFit: 'cover' | 'contain',
  lidText: LidTextConfig,
  selectedMusic: MusicTrack | null,
  isPlaying: boolean,
): Promise<BuiltBoxScene> {
  const root = new THREE.Group()
  const W = model.physicalWidthCm * 0.1 // 2.2
  const D = model.physicalHeightCm * 0.1 // 2.2
  const totalH = model.physicalDepthCm * 0.1 // 0.9
  const baseH = totalH * 0.69 // ~0.62
  const lidH = totalH * 0.31 // ~0.28
  const wallT = 0.13

  const [outerMat, innerMat, goldMat, goldTrayMat, frontPlaqueTex, artworkTex, innerLidTex] =
    await Promise.all([
      createOuterBodyMaterial(outerColor),
      createInnerMaterial(innerColor),
      createGoldHardwareMaterial(0.18),
      createGoldHardwareMaterial(0.28),
      createFrontPlaqueTexture(),
      createChestArtworkTexture(coverUrl, outerColor, coverOpacity, coverFit, lidText),
      createChestInnerLidTexture(innerColor, selectedMusic, isPlaying),
    ])

  const darkBrassMat = goldMat.clone()
  darkBrassMat.color = new THREE.Color('#a67f28')
  darkBrassMat.roughness = 0.34

  const cupPaperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dfb64d'),
    metalness: 0.72,
    roughness: 0.32,
    side: THREE.DoubleSide,
  })

  // ── BASE RIGID SHELL (hollow walls + floor) ──
  const floor = new THREE.Mesh(new RoundedBoxGeometry(W, wallT * 0.9, D, 2, 0.015), outerMat)
  floor.position.y = (wallT * 0.9) / 2
  floor.receiveShadow = true
  floor.castShadow = true
  root.add(floor)

  const fbWallGeo = new RoundedBoxGeometry(W, baseH, wallT, 3, 0.016)
  const frontWall = new THREE.Mesh(fbWallGeo, outerMat)
  frontWall.position.set(0, baseH / 2, D / 2 - wallT / 2)
  frontWall.castShadow = true
  frontWall.receiveShadow = true
  root.add(frontWall)

  const backWall = new THREE.Mesh(fbWallGeo, outerMat)
  backWall.position.set(0, baseH / 2, -D / 2 + wallT / 2)
  backWall.castShadow = true
  backWall.receiveShadow = true
  root.add(backWall)

  const sideWallGeo = new RoundedBoxGeometry(wallT, baseH, D - wallT * 2 + 0.01, 3, 0.016)
  const leftWall = new THREE.Mesh(sideWallGeo, outerMat)
  leftWall.position.set(-W / 2 + wallT / 2, baseH / 2, 0)
  leftWall.castShadow = true
  leftWall.receiveShadow = true
  root.add(leftWall)

  const rightWall = new THREE.Mesh(sideWallGeo, outerMat)
  rightWall.position.set(W / 2 - wallT / 2, baseH / 2, 0)
  rightWall.castShadow = true
  rightWall.receiveShadow = true
  root.add(rightWall)

  // Signature recessed horizontal brass trim strip around all 4 vertical sides
  const stripY = baseH * 0.5
  const stripH = 0.032
  const stripFB = new THREE.BoxGeometry(W + 0.012, stripH, 0.014)
  const stripLR = new THREE.BoxGeometry(0.014, stripH, D + 0.012)

  const sFront = new THREE.Mesh(stripFB, goldMat)
  sFront.position.set(0, stripY, D / 2 + 0.002)
  root.add(sFront)

  const sBack = new THREE.Mesh(stripFB, goldMat)
  sBack.position.set(0, stripY, -D / 2 - 0.002)
  root.add(sBack)

  const sLeft = new THREE.Mesh(stripLR, goldMat)
  sLeft.position.set(-W / 2 - 0.002, stripY, 0)
  root.add(sLeft)

  const sRight = new THREE.Mesh(stripLR, goldMat)
  sRight.position.set(W / 2 + 0.002, stripY, 0)
  root.add(sRight)

  // Front Black & Gold "Xarı Bülbül" plaque (clean solid front wall, NO card drawer!)
  const plaqueFrame = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.28, 0.016, 2, 0.006), goldMat)
  plaqueFrame.position.set(0, baseH * 0.5, D / 2 + 0.009)
  root.add(plaqueFrame)

  const plaqueMat = new THREE.MeshStandardMaterial({
    map: frontPlaqueTex,
    roughness: 0.25,
    metalness: 0.15,
  })
  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.24), plaqueMat)
  plaqueFace.position.set(0, baseH * 0.5, D / 2 + 0.019)
  root.add(plaqueFace)

  // Tiny discreet brass speaker/sound port dots on back edge (music box detail)
  for (let i = -2; i <= 2; i++) {
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 10), darkBrassMat)
    dot.rotation.x = Math.PI / 2
    dot.position.set(i * 0.06, baseH * 0.72, -D / 2 - 0.002)
    root.add(dot)
  }

  // Subtle brass corner feet lifting box 0.01 above studio floor
  const footGeo = new THREE.CylinderGeometry(0.04, 0.045, 0.018, 16)
  for (const fx of [-W / 2 + 0.18, W / 2 - 0.18]) {
    for (const fz of [-D / 2 + 0.18, D / 2 - 0.18]) {
      const foot = new THREE.Mesh(footGeo, darkBrassMat)
      foot.position.set(fx, -0.002, fz)
      root.add(foot)
    }
  }

  // ── GOLD MOLDED BLISTER TRAY (4×4 cavities) ──
  const trayInnerW = W - wallT * 2 - 0.01
  const trayInnerD = D - wallT * 2 - 0.01
  const trayTopY = baseH - 0.055
  const trayDeck = new THREE.Mesh(
    new THREE.BoxGeometry(trayInnerW, 0.032, trayInnerD),
    goldTrayMat,
  )
  trayDeck.position.set(0, trayTopY - 0.11, 0)
  trayDeck.receiveShadow = true
  root.add(trayDeck)

  const cols = model.trayCols
  const rows = model.trayRows
  const pad = 0.06
  const cellW = (trayInnerW - pad * 2) / cols
  const cellD = (trayInnerD - pad * 2) / rows
  const slotRadius = Math.min(cellW, cellD) * 0.44

  // Crisp gold divider grid framing every molded cavity
  const divH = 0.145
  const divThick = 0.02
  for (let c = 0; c <= cols; c++) {
    const x = -trayInnerW / 2 + pad + c * cellW
    const dWall = new THREE.Mesh(
      new THREE.BoxGeometry(divThick, divH, trayInnerD - pad * 2 + divThick),
      goldTrayMat,
    )
    dWall.position.set(x, trayTopY - divH / 2 + 0.02, 0)
    dWall.castShadow = true
    dWall.receiveShadow = true
    root.add(dWall)
  }
  for (let r = 0; r <= rows; r++) {
    const z = -trayInnerD / 2 + pad + r * cellD
    const dWall = new THREE.Mesh(
      new THREE.BoxGeometry(trayInnerW - pad * 2 + divThick, divH, divThick),
      goldTrayMat,
    )
    dWall.position.set(0, trayTopY - divH / 2 + 0.02, z)
    dWall.castShadow = true
    dWall.receiveShadow = true
    root.add(dWall)
  }

  // Outer collar rim sealing tray neatly to box walls
  const collarMat = goldTrayMat
  for (const s of [-1, 1]) {
    const cFB = new THREE.Mesh(new THREE.BoxGeometry(trayInnerW, 0.024, pad), collarMat)
    cFB.position.set(0, trayTopY + 0.008, s * (trayInnerD / 2 - pad / 2))
    root.add(cFB)
    const cLR = new THREE.Mesh(new THREE.BoxGeometry(pad, 0.024, trayInnerD), collarMat)
    cLR.position.set(s * (trayInnerW / 2 - pad / 2), trayTopY + 0.008, 0)
    root.add(cLR)
  }

  // Build raycastable slots
  const slots: SlotHandle[] = []
  const ringGeo = new THREE.RingGeometry(slotRadius * 0.86, slotRadius * 1.0, 36)
  const hitGeo = new THREE.CylinderGeometry(slotRadius * 1.02, slotRadius * 1.02, 0.24, 18)

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c
      const x = -trayInnerW / 2 + pad + (c + 0.5) * cellW
      const z = -trayInnerD / 2 + pad + (r + 0.5) * cellD

      // Molded circular gold rim at base of cavity
      const wellRim = new THREE.Mesh(
        new THREE.TorusGeometry(slotRadius * 0.9, 0.012, 8, 28),
        darkBrassMat,
      )
      wellRim.rotation.x = Math.PI / 2
      wellRim.position.set(x, trayTopY - 0.085, z)
      root.add(wellRim)

      const anchor = new THREE.Group()
      anchor.position.set(x, trayTopY - 0.09, z)
      root.add(anchor)

      const highlightRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      )
      highlightRing.rotation.x = -Math.PI / 2
      highlightRing.position.set(x, trayTopY + 0.026, z)
      root.add(highlightRing)

      const hitMesh = new THREE.Mesh(
        hitGeo,
        new THREE.MeshBasicMaterial({ visible: false }),
      )
      hitMesh.position.set(x, trayTopY + 0.02, z)
      hitMesh.userData = { kind: 'slot', slotIndex: idx }
      root.add(hitMesh)

      slots.push({
        index: idx,
        hitMesh,
        anchor,
        highlightRing,
        radius: slotRadius,
        chocolateId: null,
        chocolateSignature: null,
        chocolateMesh: null,
      })
    }
  }

  // ── ARTICULATED BRASS HINGES along back seam ──
  const hingeLeft = createBrassHinge(goldMat, darkBrassMat)
  hingeLeft.position.set(-W * 0.3, baseH, -D / 2 - 0.008)
  root.add(hingeLeft)

  const hingeRight = createBrassHinge(goldMat, darkBrassMat)
  hingeRight.position.set(W * 0.3, baseH, -D / 2 - 0.008)
  root.add(hingeRight)

  // ── FRONT CLASP CATCH on base ──
  const { baseCatch, lidHook } = createBrassClasp(goldMat, darkBrassMat)
  baseCatch.position.set(0, baseH - 0.075, D / 2 + 0.012)
  root.add(baseCatch)

  // ── HINGED LID PIVOT (exact hinge axis at rear top edge of base!) ──
  const lidPivot = new THREE.Group()
  lidPivot.position.set(0, baseH, -D / 2)
  root.add(lidPivot)

  // Lid walls centered relative to pivot (extends from z=0 to z=+D, y=0 to y=+lidH)
  const lidTopGeo = new RoundedBoxGeometry(W, lidH, D, 3, 0.018)
  const lidBox = new THREE.Mesh(lidTopGeo, outerMat)
  lidBox.position.set(0, lidH / 2, D / 2)
  lidBox.castShadow = true
  lidBox.receiveShadow = true
  lidBox.userData = { kind: 'lid' }
  lidPivot.add(lidBox)

  // Lid clasp hook on front edge
  lidHook.position.set(0, 0.032, D + 0.012)
  lidPivot.add(lidHook)

  // Signature recessed 3D gold picture frame on TOP face of lid
  const frameOuter = W - 0.34
  const frameInner = frameOuter - 0.14
  const frameThickness = 0.036

  for (const side of [-1, 1]) {
    const barX = new THREE.Mesh(
      new RoundedBoxGeometry(frameOuter, frameThickness, 0.075, 2, 0.01),
      goldMat,
    )
    barX.position.set(0, lidH + 0.006, D / 2 + side * (frameOuter / 2 - 0.0375))
    barX.castShadow = true
    lidPivot.add(barX)

    const barZ = new THREE.Mesh(
      new RoundedBoxGeometry(0.075, frameThickness, frameOuter - 0.12, 2, 0.01),
      goldMat,
    )
    barZ.position.set(side * (frameOuter / 2 - 0.0375), lidH + 0.006, D / 2)
    barZ.castShadow = true
    lidPivot.add(barZ)
  }

  // Cover artwork plane seated inside the recessed gold frame
  const artworkMat = new THREE.MeshStandardMaterial({
    map: artworkTex,
    roughness: 0.42,
    metalness: 0.04,
  })
  const chestArtworkMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(frameInner, frameInner),
    artworkMat,
  )
  chestArtworkMesh.rotation.x = -Math.PI / 2
  chestArtworkMesh.position.set(0, lidH + 0.003, D / 2)
  chestArtworkMesh.userData = { kind: 'lid' }
  lidPivot.add(chestArtworkMesh)

  // Real glossy glass sheet covering the framed artwork!
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.05,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    envMapIntensity: 1.6,
    depthWrite: false,
  })
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(frameInner, frameInner), glassMat)
  glassPane.rotation.x = -Math.PI / 2
  glassPane.position.set(0, lidH + 0.019, D / 2)
  lidPivot.add(glassPane)

  // Inner velvet lid panel (faces down when closed, faces user when opened ~104°)
  const innerLidPanelW = W - 0.24
  const innerLidPanelD = D - 0.24
  const innerLidMat = new THREE.MeshPhysicalMaterial({
    map: innerLidTex,
    roughness: 0.9,
    metalness: 0.04,
    sheen: 0.55,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(innerColor.isLight ? '#ffffff' : '#4a4033'),
  })
  const chestInnerLidMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(innerLidPanelW, innerLidPanelD),
    innerLidMat,
  )
  chestInnerLidMesh.rotation.x = Math.PI / 2
  chestInnerLidMesh.position.set(0, -0.003, D / 2)
  lidPivot.add(chestInnerLidMesh)

  // Invisible raycast target right over the Music Module medallion card inside the inner lid
  // (drawn near canvas bottom y=696..860 => near the hinge at -z offset from lid center)
  const musicHitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(innerLidPanelW * 0.74, innerLidPanelD * 0.21),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  musicHitMesh.rotation.x = Math.PI / 2
  musicHitMesh.position.set(0, -0.009, D / 2 - innerLidPanelD * 0.26)
  musicHitMesh.userData = { kind: 'music-button' }
  lidPivot.add(musicHitMesh)

  // Brass magnetic catch dots on inner lid border
  for (const mx of [-W * 0.36, W * 0.36]) {
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.008, 12), darkBrassMat)
    dot.position.set(mx, -0.002, D - 0.075)
    lidPivot.add(dot)
  }

  // Slight natural offset so bottom feet kiss floor at y=0
  root.position.y = 0.01

  const outerMaterials = [outerMat]
  const innerMaterials = [innerMat]

  return {
    root,
    modelId: model.id,
    style: model.boxStyle,
    lidPivot,
    openLidAngle: -1.76, // ~-101° upright like the photo!
    outerMaterials,
    innerMaterials,
    chestArtworkMesh,
    chestInnerLidMesh,
    musicHitMesh,
    lidClickMeshes: [lidBox, chestArtworkMesh],
    slots,
    closedSize: new THREE.Vector3(W, totalH, D),
    openSize: new THREE.Vector3(W, baseH + D * 0.96, D * 1.45),
    dispose: () => disposeHierarchy(root),
    async updateOuterColor(color) {
      const next = await createOuterBodyMaterial(color)
      outerMat.color.copy(next.color)
      outerMat.map = next.map
      outerMat.roughnessMap = next.roughnessMap
      outerMat.bumpMap = next.bumpMap
      outerMat.bumpScale = next.bumpScale
      outerMat.metalness = next.metalness
      outerMat.roughness = next.roughness
      outerMat.clearcoat = next.clearcoat
      outerMat.clearcoatRoughness = next.clearcoatRoughness
      outerMat.sheen = next.sheen
      outerMat.envMapIntensity = next.envMapIntensity
      outerMat.needsUpdate = true
      next.dispose()
    },
    async updateInnerColor(color, _m, music, playing) {
      const nextTex = await createChestInnerLidTexture(color, music, playing)
      innerLidMat.map?.dispose()
      innerLidMat.map = nextTex
      innerLidMat.sheenColor = new THREE.Color(color.isLight ? '#ffffff' : '#4a4033')
      innerLidMat.needsUpdate = true
    },
    async updateLidArtwork(url, color, opacity, fit, text) {
      const nextTex = await createChestArtworkTexture(url, color, opacity, fit, text)
      artworkMat.map?.dispose()
      artworkMat.map = nextTex
      artworkMat.needsUpdate = true
    },
    async updateSleeveLid() {
      // N/A for chest
    },
    async updateChestInnerLid(color, music, playing) {
      const nextTex = await createChestInnerLidTexture(color, music, playing)
      innerLidMat.map?.dispose()
      innerLidMat.map = nextTex
      innerLidMat.needsUpdate = true
    },
    async syncChocolates(slotIds, catalog, animateSlotIndex = null) {
      await syncSlotsList(slots, slotIds, catalog, cupPaperMat, true, animateSlotIndex)
    },
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 2. STANDARD SLIDING SLEEVE BOXES (Slim 1×4/1×5 & Square 3×3/4×4)
//    Faithful to photos 2, 3, 4, and 5!
// ═════════════════════════════════════════════════════════════════════════════
export async function buildSlidingBox(
  model: BoxModelOption,
  outerColor: BoxColorOption,
  innerColor: BoxColorOption,
  lidText: LidTextConfig,
): Promise<BuiltBoxScene> {
  const root = new THREE.Group()
  const isSlim = model.boxStyle === 'sliding-slim'

  // Real physical proportions (1 unit = 10 cm)
  const W = model.physicalWidthCm * 0.1
  const D = model.physicalHeightCm * 0.1
  const H = model.physicalDepthCm * 0.1
  const sleeveWall = 0.026

  const [outerMat, innerMat, sleeveLidTex, goldMat] = await Promise.all([
    createOuterBodyMaterial(outerColor),
    createInnerMaterial(innerColor),
    createSleeveLidTextures(model, outerColor, lidText),
    createGoldHardwareMaterial(0.24),
  ])

  const trayAccentMat = innerColor.finish === 'foil' ? innerMat : goldMat

  // ── HOLLOW OUTER RIGID SLEEVE ──
  // Open along Z for Slim (slides toward -Z/top), open along X for Square (slides toward -X/left)
  const bottomWall = new THREE.Mesh(
    new RoundedBoxGeometry(W, sleeveWall, D, 2, 0.008),
    outerMat,
  )
  bottomWall.position.y = sleeveWall / 2
  bottomWall.castShadow = true
  bottomWall.receiveShadow = true
  root.add(bottomWall)

  const topWall = new THREE.Mesh(
    new RoundedBoxGeometry(W, sleeveWall, D, 2, 0.008),
    outerMat,
  )
  topWall.position.y = H - sleeveWall / 2
  topWall.castShadow = true
  topWall.receiveShadow = true
  topWall.userData = { kind: 'lid' }
  root.add(topWall)

  if (isSlim) {
    // Left & right walls close the long sleeve; front (+Z) & back (-Z) open
    const sideGeo = new RoundedBoxGeometry(sleeveWall, H, D, 2, 0.008)
    const lWall = new THREE.Mesh(sideGeo, outerMat)
    lWall.position.set(-W / 2 + sleeveWall / 2, H / 2, 0)
    lWall.castShadow = true
    lWall.receiveShadow = true
    root.add(lWall)

    const rWall = new THREE.Mesh(sideGeo, outerMat)
    rWall.position.set(W / 2 - sleeveWall / 2, H / 2, 0)
    rWall.castShadow = true
    rWall.receiveShadow = true
    root.add(rWall)

    // Thin gold foil lip visible right along mouth edge
    const lipGeo = new THREE.BoxGeometry(W - sleeveWall * 2, 0.012, 0.014)
    const mouthLip = new THREE.Mesh(lipGeo, goldMat)
    mouthLip.position.set(0, H - sleeveWall, -D / 2 + 0.007)
    root.add(mouthLip)
  } else {
    // Front & back walls close the square sleeve; left (-X) & right (+X) open
    const fbGeo = new RoundedBoxGeometry(W, H, sleeveWall, 2, 0.008)
    const fWall = new THREE.Mesh(fbGeo, outerMat)
    fWall.position.set(0, H / 2, D / 2 - sleeveWall / 2)
    fWall.castShadow = true
    fWall.receiveShadow = true
    root.add(fWall)

    const bWall = new THREE.Mesh(fbGeo, outerMat)
    bWall.position.set(0, H / 2, -D / 2 + sleeveWall / 2)
    bWall.castShadow = true
    bWall.receiveShadow = true
    root.add(bWall)
  }

  // Dedicated high-resolution foil-stamped top panel (gold foil physically reflects!)
  const lidMat = new THREE.MeshStandardMaterial({
    map: sleeveLidTex.map,
    metalnessMap: sleeveLidTex.metalnessMap,
    roughnessMap: sleeveLidTex.roughnessMap,
    bumpMap: sleeveLidTex.bumpMap,
    bumpScale: 0.01,
    metalness: 0.92,
    roughness: 0.95,
    envMapIntensity: 1.45,
  })
  const sleeveLidMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.006, D - 0.006),
    lidMat,
  )
  sleeveLidMesh.rotation.x = -Math.PI / 2
  sleeveLidMesh.position.y = H + 0.0025
  sleeveLidMesh.receiveShadow = true
  sleeveLidMesh.userData = { kind: 'lid' }
  root.add(sleeveLidMesh)

  // Subtle gold foil side trim strips matching real sleeves
  if (!isSlim) {
    const edgeStrip = new THREE.BoxGeometry(W + 0.004, 0.012, 0.008)
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(edgeStrip, goldMat)
      strip.position.set(0, H - 0.006, s * (D / 2 + 0.001))
      root.add(strip)
    }
  } else {
    const edgeStrip = new THREE.BoxGeometry(0.008, 0.012, D + 0.004)
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(edgeStrip, goldMat)
      strip.position.set(s * (W / 2 + 0.001), H - 0.006, 0)
      root.add(strip)
    }
  }

  // ── SLIDING INNER GOLD MITERED TRAY ──
  const trayPivot = new THREE.Group()
  root.add(trayPivot)

  const gap = 0.014
  const trayW = isSlim ? W - sleeveWall * 2 - gap : W - gap
  const trayD = isSlim ? D - gap : D - sleeveWall * 2 - gap
  const trayH = H - sleeveWall * 2 - 0.014
  const rimT = isSlim ? 0.068 : 0.09 // signature thick mitered gold frame border!
  const trayBaseY = sleeveWall + 0.006

  // Tray floor
  const trayFloor = new THREE.Mesh(
    new THREE.BoxGeometry(trayW, 0.022, trayD),
    trayAccentMat,
  )
  trayFloor.position.y = trayBaseY + 0.011
  trayFloor.castShadow = true
  trayFloor.receiveShadow = true
  trayPivot.add(trayFloor)

  // Outer mitered thick gold border walls
  const fbRimGeo = new THREE.BoxGeometry(trayW, trayH, rimT)
  const fRim = new THREE.Mesh(fbRimGeo, trayAccentMat)
  fRim.position.set(0, trayBaseY + trayH / 2, trayD / 2 - rimT / 2)
  fRim.castShadow = true
  fRim.receiveShadow = true
  trayPivot.add(fRim)

  const bRim = new THREE.Mesh(fbRimGeo, trayAccentMat)
  bRim.position.set(0, trayBaseY + trayH / 2, -trayD / 2 + rimT / 2)
  bRim.castShadow = true
  bRim.receiveShadow = true
  trayPivot.add(bRim)

  const lrRimGeo = new THREE.BoxGeometry(rimT, trayH, trayD - rimT * 2 + 0.006)
  const lRim = new THREE.Mesh(lrRimGeo, trayAccentMat)
  lRim.position.set(-trayW / 2 + rimT / 2, trayBaseY + trayH / 2, 0)
  lRim.castShadow = true
  lRim.receiveShadow = true
  trayPivot.add(lRim)

  const rRim = new THREE.Mesh(lrRimGeo, trayAccentMat)
  rRim.position.set(trayW / 2 - rimT / 2, trayBaseY + trayH / 2, 0)
  rRim.castShadow = true
  rRim.receiveShadow = true
  trayPivot.add(rRim)

  // Satin gold pull ribbon loop on the top/outer end of slim boxes!
  if (isSlim) {
    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.045, trayBaseY + trayH * 0.55, -trayD / 2 + 0.01),
      new THREE.Vector3(-0.06, trayBaseY + trayH * 0.55, -trayD / 2 - 0.13),
      new THREE.Vector3(0, trayBaseY + trayH * 0.55, -trayD / 2 - 0.17),
      new THREE.Vector3(0.06, trayBaseY + trayH * 0.55, -trayD / 2 - 0.13),
      new THREE.Vector3(0.045, trayBaseY + trayH * 0.55, -trayD / 2 + 0.01),
    ])
    const ribbonGeo = new THREE.TubeGeometry(loopCurve, 24, 0.015, 8, false)
    ribbonGeo.scale(1, 2.2, 1) // flatten ribbon profile realistically
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#cfa038'),
      roughness: 0.34,
      metalness: 0.42,
      sheen: 1.0,
      sheenColor: new THREE.Color('#ffe59d'),
      sheenRoughness: 0.38,
    })
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat)
    ribbon.position.y = -(trayBaseY + trayH * 0.55) * 1.2
    ribbon.castShadow = true
    trayPivot.add(ribbon)
  }

  // Interior thin gold grid dividers (matching photos 2-5!)
  const cols = model.trayCols
  const rows = model.trayRows
  const innerW = trayW - rimT * 2
  const innerD = trayD - rimT * 2
  const cellW = innerW / cols
  const cellD = innerD / rows
  const slotRadius = Math.min(cellW, cellD) * 0.45
  const divH = trayH * 0.88
  const divThick = 0.014

  for (let c = 1; c < cols; c++) {
    const x = -innerW / 2 + c * cellW
    const dWall = new THREE.Mesh(
      new THREE.BoxGeometry(divThick, divH, innerD),
      trayAccentMat,
    )
    dWall.position.set(x, trayBaseY + divH / 2 + 0.01, 0)
    dWall.castShadow = true
    dWall.receiveShadow = true
    trayPivot.add(dWall)
  }
  for (let r = 1; r < rows; r++) {
    const z = -innerD / 2 + r * cellD
    const dWall = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, divH, divThick),
      trayAccentMat,
    )
    dWall.position.set(0, trayBaseY + divH / 2 + 0.01, z)
    dWall.castShadow = true
    dWall.receiveShadow = true
    trayPivot.add(dWall)
  }

  // Build raycastable chocolate slots inside the sliding tray
  const slots: SlotHandle[] = []
  const ringGeo = new THREE.RingGeometry(slotRadius * 0.82, slotRadius * 0.96, 32)
  const hitGeo = new THREE.CylinderGeometry(slotRadius * 0.98, slotRadius * 0.98, trayH, 16)

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c
      const x = -innerW / 2 + (c + 0.5) * cellW
      const z = -innerD / 2 + (r + 0.5) * cellD

      const anchor = new THREE.Group()
      anchor.position.set(x, trayBaseY + 0.024, z)
      trayPivot.add(anchor)

      const highlightRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      )
      highlightRing.rotation.x = -Math.PI / 2
      highlightRing.position.set(x, trayBaseY + trayH + 0.008, z)
      trayPivot.add(highlightRing)

      const hitMesh = new THREE.Mesh(
        hitGeo,
        new THREE.MeshBasicMaterial({ visible: false }),
      )
      hitMesh.position.set(x, trayBaseY + trayH / 2, z)
      hitMesh.userData = { kind: 'slot', slotIndex: idx }
      trayPivot.add(hitMesh)

      slots.push({
        index: idx,
        hitMesh,
        anchor,
        highlightRing,
        radius: slotRadius,
        chocolateId: null,
        chocolateSignature: null,
        chocolateMesh: null,
      })
    }
  }

  // Slide out far enough to reveal ALL cavities cleanly for interactive clicking!
  const openSlideOffset = isSlim
    ? new THREE.Vector3(0, 0, -(D * 0.96))
    : new THREE.Vector3(-(W * 0.96), 0, 0)

  const openSize = isSlim
    ? new THREE.Vector3(W, H, D * 1.98)
    : new THREE.Vector3(W * 1.98, H, D)

  return {
    root,
    modelId: model.id,
    style: model.boxStyle,
    trayPivot,
    openSlideOffset,
    outerMaterials: [outerMat],
    innerMaterials: [innerMat],
    sleeveLidMesh,
    lidClickMeshes: [topWall, sleeveLidMesh],
    slots,
    closedSize: new THREE.Vector3(W, H, D),
    openSize,
    dispose: () => disposeHierarchy(root),
    async updateOuterColor(color, m, text) {
      const [nextOuter, nextLidTex] = await Promise.all([
        createOuterBodyMaterial(color),
        createSleeveLidTextures(m, color, text),
      ])
      outerMat.color.copy(nextOuter.color)
      outerMat.map = nextOuter.map
      outerMat.roughnessMap = nextOuter.roughnessMap
      outerMat.bumpMap = nextOuter.bumpMap
      outerMat.bumpScale = nextOuter.bumpScale
      outerMat.metalness = nextOuter.metalness
      outerMat.roughness = nextOuter.roughness
      outerMat.clearcoat = nextOuter.clearcoat
      outerMat.sheen = nextOuter.sheen
      outerMat.envMapIntensity = nextOuter.envMapIntensity
      outerMat.needsUpdate = true
      nextOuter.dispose()

      lidMat.map?.dispose()
      lidMat.metalnessMap?.dispose()
      lidMat.roughnessMap?.dispose()
      lidMat.bumpMap?.dispose()
      lidMat.map = nextLidTex.map
      lidMat.metalnessMap = nextLidTex.metalnessMap
      lidMat.roughnessMap = nextLidTex.roughnessMap
      lidMat.bumpMap = nextLidTex.bumpMap
      lidMat.needsUpdate = true
    },
    async updateInnerColor(color) {
      const nextInner = await createInnerMaterial(color)
      innerMat.color.copy(nextInner.color)
      innerMat.map = nextInner.map
      innerMat.roughnessMap = nextInner.roughnessMap
      innerMat.bumpMap = nextInner.bumpMap
      innerMat.bumpScale = nextInner.bumpScale
      innerMat.metalness = nextInner.metalness
      innerMat.roughness = nextInner.roughness
      innerMat.sheen = nextInner.sheen
      innerMat.sheenColor.copy(nextInner.sheenColor)
      innerMat.envMapIntensity = nextInner.envMapIntensity
      innerMat.needsUpdate = true
      nextInner.dispose()
    },
    async updateLidArtwork() {
      // N/A for standard sleeves
    },
    async updateSleeveLid(m, color, text) {
      const nextLidTex = await createSleeveLidTextures(m, color, text)
      lidMat.map?.dispose()
      lidMat.metalnessMap?.dispose()
      lidMat.roughnessMap?.dispose()
      lidMat.bumpMap?.dispose()
      lidMat.map = nextLidTex.map
      lidMat.metalnessMap = nextLidTex.metalnessMap
      lidMat.roughnessMap = nextLidTex.roughnessMap
      lidMat.bumpMap = nextLidTex.bumpMap
      lidMat.needsUpdate = true
    },
    async updateChestInnerLid() {
      // N/A for standard sleeves
    },
    async syncChocolates(slotIds, catalog, animateSlotIndex = null) {
      await syncSlotsList(slots, slotIds, catalog, trayAccentMat, false, animateSlotIndex)
    },
  }
}

// ── Shared chocolate slot sync helper ────────────────────────────────────────
async function syncSlotsList(
  slots: SlotHandle[],
  slotIds: Array<string | null>,
  catalog: ChocolateOption[],
  cupMat: THREE.Material,
  withCup: boolean,
  animateSlotIndex: number | null,
) {
  await Promise.all(
    slots.map(async (slot) => {
      const desiredId = slotIds[slot.index] ?? null
      const ch = desiredId ? catalog.find((c) => c.id === desiredId) ?? null : null
      const desiredSig = ch ? getChocolateVisualKey(ch) : null

      if (desiredId === slot.chocolateId && desiredSig === slot.chocolateSignature) {
        return
      }

      // Clear previous piece (dispose only non-shared geometries; cached assets are reused)
      if (slot.chocolateMesh) {
        slot.anchor.remove(slot.chocolateMesh)
        const disposedGeos = new Set<THREE.BufferGeometry>()
        slot.chocolateMesh.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh &&
            obj.geometry &&
            !obj.geometry.userData?.sharedChocolate
          ) {
            disposedGeos.add(obj.geometry)
          }
        })
        disposedGeos.forEach((g) => g.dispose())
        slot.chocolateMesh = null
      }
      slot.chocolateId = desiredId
      slot.chocolateSignature = desiredSig

      if (!desiredId || !ch) return

      const piece = await createChocolatePiece(ch, slot.radius, cupMat, withCup)
      if (slot.chocolateId !== desiredId || slot.chocolateSignature !== desiredSig) {
        // Stale async resolution guard
        const disposedGeos = new Set<THREE.BufferGeometry>()
        piece.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh &&
            obj.geometry &&
            !obj.geometry.userData?.sharedChocolate
          ) {
            disposedGeos.add(obj.geometry)
          }
        })
        disposedGeos.forEach((g) => g.dispose())
        return
      }
      slot.chocolateMesh = piece
      slot.anchor.add(piece)

      if (animateSlotIndex === slot.index) {
        piece.position.y = 0.28
        piece.scale.set(0.84, 0.84, 0.84)
      }
    }),
  )
}
