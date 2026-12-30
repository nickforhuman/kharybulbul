<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import gsap from 'gsap'
import { Box, BookOpen, Minus, Move3d, Plus, RotateCcw, ZoomIn } from '@lucide/vue'
import { useAudioStore } from '@/stores/audioStore'
import { useBoxStore } from '@/stores/boxStore'
import { getChocolateVisualKey } from '@/services/chocolateCatalog'
import {
  buildMusicalChest,
  buildSlidingBox,
  type BuiltBoxScene,
} from './three/boxBuilders'
import { createStudioFloorTexture } from './three/textures'

const boxStore = useBoxStore()
const audioStore = useAudioStore()

const stageRef = ref<HTMLElement | null>(null)
const canvasHostRef = ref<HTMLElement | null>(null)
const isLoadingModel = ref(true)

// Floating 3D slot hover tooltip
const hoverTip = ref<{
  visible: boolean
  x: number
  y: number
  text: string
}>({ visible: false, x: 0, y: 0, text: '' })

const model = computed(() => boxStore.selectedBoxModel)
const isOpen = computed(() => boxStore.cameraPreset.viewMode === 'open')

// ── Three.js Engine State ────────────────────────────────────────────────────
let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let controls: OrbitControls | null = null
let pmrem: THREE.PMREMGenerator | null = null
let envTarget: THREE.WebGLRenderTarget | null = null
let currentBox: BuiltBoxScene | null = null
let floorTex: THREE.CanvasTexture | null = null
let rafId = 0
let resizeObserver: ResizeObserver | null = null
let isDisposed = false
let buildSeq = 0

// Pointer interaction state
const raycaster = new THREE.Raycaster()
const pointerNdc = new THREE.Vector2()
let pointerDownPos = { x: 0, y: 0 }
let hoveredSlotIndex: number | null = null
let userInteractedSinceCameraMove = false
let activeCameraTween: gsap.core.Tween | null = null
let activeTargetTween: gsap.core.Tween | null = null

// Ambient studio floating animation clock
const clock = new THREE.Clock()

// ── Camera Shot Calculator (fits each box model & step naturally in 3D!) ─────
function getStepCameraPose(): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const step = boxStore.activeStep
  const open = isOpen.value
  const style = model.value.boxStyle
  const w = model.value.physicalWidthCm * 0.1
  const d = model.value.physicalHeightCm * 0.1
  const h = model.value.physicalDepthCm * 0.1
  const zoomFactor = 1 / Math.max(0.55, 1 + (boxStore.cameraPreset.scale - 1) * 0.42)

  // Aspect correction so narrow viewports pull camera slightly back
  const aspect =
    stageRef.value && stageRef.value.clientHeight > 0
      ? stageRef.value.clientWidth / stageRef.value.clientHeight
      : 1.25
  const aspectBoost = aspect < 1 ? Math.min(1.55, 1 / aspect) : 1

  if (style === 'chest-hinged') {
    if (open) {
      if (step === 'chocolates') {
        return {
          pos: new THREE.Vector3(0.55, 3.65 * zoomFactor * aspectBoost, 2.7 * zoomFactor * aspectBoost),
          target: new THREE.Vector3(0, 0.58, 0.12),
        }
      }
      if (step === 'music') {
        return {
          pos: new THREE.Vector3(0.95, 2.15 * zoomFactor * aspectBoost, 3.6 * zoomFactor * aspectBoost),
          target: new THREE.Vector3(0, 1.38, -0.52),
        }
      }
      return {
        pos: new THREE.Vector3(1.85 * aspectBoost, 2.8 * aspectBoost, 3.65 * aspectBoost),
        target: new THREE.Vector3(0, 1.05, -0.25),
      }
    }

    // Closed Musical Chest
    if (step === 'cover') {
      return {
        pos: new THREE.Vector3(0.45, 3.35 * aspectBoost, 1.7 * aspectBoost),
        target: new THREE.Vector3(0, h * 0.85, 0.05),
      }
    }
    if (step === 'text') {
      return {
        pos: new THREE.Vector3(0.18, 2.9 * aspectBoost, 1.25 * aspectBoost),
        target: new THREE.Vector3(0, h * 0.9, 0.04),
      }
    }
    // Hero 3/4 view matching studio photo!
    return {
      pos: new THREE.Vector3(2.35 * zoomFactor * aspectBoost, 2.25 * zoomFactor * aspectBoost, 3.15 * zoomFactor * aspectBoost),
      target: new THREE.Vector3(0, h * 0.48, 0),
    }
  }

  if (style === 'sliding-slim') {
    if (open) {
      const zCenter = -d * 0.48
      return {
        pos: new THREE.Vector3(2.15 * zoomFactor * aspectBoost, 3.45 * zoomFactor * aspectBoost, (zCenter + 2.35) * aspectBoost),
        target: new THREE.Vector3(0, h * 0.4, zCenter),
      }
    }
    if (step === 'text') {
      return {
        pos: new THREE.Vector3(0.25, 2.55 * aspectBoost, 0.95 * aspectBoost),
        target: new THREE.Vector3(0, h, 0),
      }
    }
    return {
      pos: new THREE.Vector3(1.55 * zoomFactor * aspectBoost, 2.55 * zoomFactor * aspectBoost, 2.2 * zoomFactor * aspectBoost),
      target: new THREE.Vector3(0, h * 0.45, 0),
    }
  }

  // Square Sliding Sleeves (3×3 Sky, 4×4 Ruby)
  if (open) {
    const xCenter = -w * 0.48
    if (step === 'chocolates') {
      return {
        pos: new THREE.Vector3(xCenter - 0.15, 3.85 * zoomFactor * aspectBoost, 2.25 * zoomFactor * aspectBoost),
        target: new THREE.Vector3(xCenter, h * 0.45, 0.05),
      }
    }
    return {
      pos: new THREE.Vector3(xCenter + 1.5 * aspectBoost, 3.5 * aspectBoost, 3.2 * aspectBoost),
      target: new THREE.Vector3(xCenter, h * 0.42, 0),
    }
  }
  if (step === 'text') {
    return {
      pos: new THREE.Vector3(0.25, 2.85 * aspectBoost, 1.05 * aspectBoost),
      target: new THREE.Vector3(0, h, 0),
    }
  }
  return {
    pos: new THREE.Vector3(1.9 * zoomFactor * aspectBoost, 2.65 * zoomFactor * aspectBoost, 2.5 * zoomFactor * aspectBoost),
    target: new THREE.Vector3(0, h * 0.45, 0),
  }
}

function animateCameraToPose(immediate = false) {
  if (!camera || !controls) return
  const pose = getStepCameraPose()
  activeCameraTween?.kill()
  activeTargetTween?.kill()
  userInteractedSinceCameraMove = false

  if (immediate) {
    camera.position.copy(pose.pos)
    controls.target.copy(pose.target)
    controls.update()
    return
  }

  activeCameraTween = gsap.to(camera.position, {
    x: pose.pos.x,
    y: pose.pos.y,
    z: pose.pos.z,
    duration: 0.95,
    ease: 'power3.out',
    onUpdate: () => controls?.update(),
  })

  activeTargetTween = gsap.to(controls.target, {
    x: pose.target.x,
    y: pose.target.y,
    z: pose.target.z,
    duration: 0.95,
    ease: 'power3.out',
  })
}

function applyBoxOpenState(immediate = false) {
  if (!currentBox) return
  const open = isOpen.value

  if (currentBox.lidPivot && typeof currentBox.openLidAngle === 'number') {
    const targetRot = open ? currentBox.openLidAngle : 0
    if (immediate) {
      currentBox.lidPivot.rotation.x = targetRot
    } else {
      gsap.to(currentBox.lidPivot.rotation, {
        x: targetRot,
        duration: 0.95,
        ease: open ? 'power3.out' : 'power3.inOut',
      })
    }
  }

  if (currentBox.trayPivot && currentBox.openSlideOffset) {
    const targetX = open ? currentBox.openSlideOffset.x : 0
    const targetZ = open ? currentBox.openSlideOffset.z : 0
    if (immediate) {
      currentBox.trayPivot.position.set(targetX, 0, targetZ)
    } else {
      gsap.to(currentBox.trayPivot.position, {
        x: targetX,
        z: targetZ,
        duration: 0.92,
        ease: 'power3.out',
      })
    }
  }
}

// ── Rebuild 3D Box when switching models ─────────────────────────────────────
async function loadCurrentBoxModel(immediate = false) {
  if (!scene) return
  const mySeq = ++buildSeq
  isLoadingModel.value = true

  const m = boxStore.selectedBoxModel
  const isPlaying =
    Boolean(boxStore.selectedMusic) &&
    audioStore.playingTrackId === boxStore.selectedMusic?.id &&
    audioStore.isPlaying

  const built =
    m.boxStyle === 'chest-hinged'
      ? await buildMusicalChest(
          m,
          boxStore.selectedOuterColor,
          boxStore.selectedInnerColor,
          boxStore.activeCoverImageUrl,
          boxStore.coverImageOpacity,
          boxStore.coverImageFit,
          boxStore.lidText,
          boxStore.selectedMusic,
          isPlaying,
        )
      : await buildSlidingBox(
          m,
          boxStore.selectedOuterColor,
          boxStore.selectedInnerColor,
          boxStore.lidText,
        )

  // Abort if another model switch started while loading textures
  if (isDisposed || mySeq !== buildSeq || !scene) {
    built.dispose()
    return
  }

  // Remove old box smoothly
  if (currentBox) {
    scene.remove(currentBox.root)
    currentBox.dispose()
  }

  currentBox = built
  scene.add(built.root)

  // Populate initial chocolates
  await built.syncChocolates(boxStore.slotChocolateIds, boxStore.chocolates)

  if (isDisposed || mySeq !== buildSeq) return

  applyBoxOpenState(true)

  // Subtle tactile pop-in when switching models
  if (!immediate) {
    built.root.scale.set(0.9, 0.9, 0.9)
    gsap.to(built.root.scale, {
      x: 1,
      y: 1,
      z: 1,
      duration: 0.55,
      ease: 'back.out(1.4)',
    })
  }

  animateCameraToPose(immediate)
  isLoadingModel.value = false
}

// ── Initialize Three.js Studio Scene ─────────────────────────────────────────
function initThree() {
  if (!canvasHostRef.value) return
  const host = canvasHostRef.value
  const width = Math.max(1, host.clientWidth)
  const height = Math.max(1, host.clientHeight)

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(width, height)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.outputColorSpace = THREE.SRGBColorSpace
  host.appendChild(renderer.domElement)

  scene = new THREE.Scene()

  // Crisp studio softbox environment reflections (makes brass, gold foil & glass gleam!)
  pmrem = new THREE.PMREMGenerator(renderer)
  envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envTarget.texture

  // Soft ivory-alabaster distance fog seamlessly blending studio floor horizon
  scene.fog = new THREE.Fog('#f3efe6', 9.5, 22)

  camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 50)
  camera.position.set(2.35, 2.25, 3.15)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.075
  controls.minDistance = 1.35
  controls.maxDistance = 10.5
  controls.maxPolarAngle = Math.PI / 2 - 0.04 // stay cleanly above studio floor
  controls.minPolarAngle = 0.08
  controls.enablePan = false
  controls.addEventListener('start', () => {
    userInteractedSinceCameraMove = true
    activeCameraTween?.kill()
    activeTargetTween?.kill()
  })

  // ── 3-Point Luxury Studio Lighting Rig ──
  const hemi = new THREE.HemisphereLight('#fffdf8', '#dfd7c6', 0.85)
  hemi.position.set(0, 8, 0)
  scene.add(hemi)

  // Warm key softbox light casting crisp soft shadows
  const keyLight = new THREE.DirectionalLight('#fff5e4', 2.05)
  keyLight.position.set(4.5, 7.2, 4.8)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(2048, 2048)
  keyLight.shadow.camera.near = 1
  keyLight.shadow.camera.far = 20
  const d = 4.2
  keyLight.shadow.camera.left = -d
  keyLight.shadow.camera.right = d
  keyLight.shadow.camera.top = d
  keyLight.shadow.camera.bottom = -d
  keyLight.shadow.bias = -0.00035
  keyLight.shadow.normalBias = 0.018
  keyLight.shadow.radius = 3.2
  scene.add(keyLight)

  // Cool architectural fill light
  const fillLight = new THREE.DirectionalLight('#e8f0f6', 0.72)
  fillLight.position.set(-5.2, 3.8, 2.2)
  scene.add(fillLight)

  // Back/Rim gold accent light for crisp edge highlights on lid & brass hinges
  const rimLight = new THREE.DirectionalLight('#ffeac2', 1.1)
  rimLight.position.set(-2.5, 4.5, -5.2)
  scene.add(rimLight)

  // ── Grounded Studio Floor with Subtle Architectural Gold Rings ──
  floorTex = createStudioFloorTexture()
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.92,
    metalness: 0.02,
  })
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), floorMat)
  floorMesh.rotation.x = -Math.PI / 2
  floorMesh.position.y = 0
  floorMesh.receiveShadow = true
  scene.add(floorMesh)

  // Start rendering loop
  const renderLoop = () => {
    if (isDisposed) return
    rafId = requestAnimationFrame(renderLoop)
    const elapsed = clock.getElapsedTime()

    // Subtle specular breathing when user is admiring the closed box
    if (currentBox && !userInteractedSinceCameraMove && boxStore.activeStep === 'box') {
      currentBox.root.rotation.y = Math.sin(elapsed * 0.45) * 0.045
    } else if (currentBox) {
      currentBox.root.rotation.y *= 0.92
    }

    // Highlight selected slot gently in chocolates mode
    if (currentBox) {
      for (const slot of currentBox.slots) {
        const isHovered = hoveredSlotIndex === slot.index && isOpen.value
        const isSelected =
          boxStore.selectedSlotIndex === slot.index &&
          boxStore.activeStep === 'chocolates' &&
          isOpen.value
        const ringMat = slot.highlightRing.material as THREE.MeshBasicMaterial
        const targetOpacity = isHovered ? 0.92 : isSelected ? 0.65 : 0
        ringMat.opacity += (targetOpacity - ringMat.opacity) * 0.18
        ringMat.color.set(isHovered ? 0xffffff : 0xe5c266)
      }
    }

    controls?.update()
    if (renderer && scene && camera) {
      renderer.render(scene, camera)
    }
  }
  renderLoop()

  // Load initial box model immediately
  void loadCurrentBoxModel(true)
}

function handleResize() {
  if (!canvasHostRef.value || !renderer || !camera) return
  const width = Math.max(1, canvasHostRef.value.clientWidth)
  const height = Math.max(1, canvasHostRef.value.clientHeight)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height)
}

// ── Raycasting Helpers for Interactive 3D Click & Hover ──────────────────────
function getInteractiveTargets(): THREE.Object3D[] {
  if (!currentBox) return []
  const targets: THREE.Object3D[] = []
  if (isOpen.value) {
    for (const s of currentBox.slots) targets.push(s.hitMesh)
    if (currentBox.musicHitMesh) targets.push(currentBox.musicHitMesh)
  } else {
    targets.push(...currentBox.lidClickMeshes)
  }
  return targets
}

function updatePointerNdc(event: PointerEvent) {
  if (!renderer) return
  const rect = renderer.domElement.getBoundingClientRect()
  pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
  pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
  return rect
}

function handlePointerMove(event: PointerEvent) {
  if (!camera || !renderer || !currentBox) return
  const rect = updatePointerNdc(event)
  if (!rect) return

  raycaster.setFromCamera(pointerNdc, camera)
  const hits = raycaster.intersectObjects(getInteractiveTargets(), false)
  const first = hits[0]

  if (first && first.object.userData.kind === 'slot') {
    const idx = first.object.userData.slotIndex as number
    hoveredSlotIndex = idx
    renderer.domElement.style.cursor = 'pointer'
    const ch = boxStore.getChocolateBySlot(idx)
    hoverTip.value = {
      visible: true,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      text: ch ? `${idx + 1}. ${ch.name}` : `${idx + 1}. Boş xana — şokolad əlavə et`,
    }
  } else if (first && first.object.userData.kind === 'music-button') {
    hoveredSlotIndex = null
    renderer.domElement.style.cursor = 'pointer'
    hoverTip.value = {
      visible: true,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      text: boxStore.selectedMusic
        ? `Musiqi: ${boxStore.selectedMusic.title} (Səsləndir / Dayandır)`
        : 'Musiqi seçmək üçün klikləyin',
    }
  } else if (first && first.object.userData.kind === 'lid') {
    hoveredSlotIndex = null
    renderer.domElement.style.cursor = 'pointer'
    hoverTip.value.visible = false
  } else {
    hoveredSlotIndex = null
    renderer.domElement.style.cursor = 'grab'
    hoverTip.value.visible = false
  }
}

function handlePointerDown(event: PointerEvent) {
  pointerDownPos = { x: event.clientX, y: event.clientY }
}

function handlePointerUp(event: PointerEvent) {
  if (!camera || !currentBox) return
  const dist = Math.hypot(event.clientX - pointerDownPos.x, event.clientY - pointerDownPos.y)
  // Ignore orbit drags
  if (dist > 6) return

  updatePointerNdc(event)
  raycaster.setFromCamera(pointerNdc, camera)
  const hits = raycaster.intersectObjects(getInteractiveTargets(), false)
  const first = hits[0]
  if (!first) return

  const kind = first.object.userData.kind
  if (kind === 'slot') {
    const idx = first.object.userData.slotIndex as number
    boxStore.assignChocolateToSlot(idx)
    void animateChocolatePlacement(idx)
  } else if (kind === 'music-button') {
    if (boxStore.selectedMusic) {
      audioStore.togglePlay(boxStore.selectedMusic)
    } else {
      boxStore.setStep('music')
    }
  } else if (kind === 'lid') {
    boxStore.setManualView('open')
  }
}

function handlePointerLeave() {
  hoveredSlotIndex = null
  hoverTip.value.visible = false
}

async function animateChocolatePlacement(slotIndex: number) {
  if (!currentBox) return
  await currentBox.syncChocolates(boxStore.slotChocolateIds, boxStore.chocolates, slotIndex)
  const slot = currentBox.slots[slotIndex]
  if (!slot?.chocolateMesh) return
  gsap.fromTo(
    slot.chocolateMesh.position,
    { y: 0.28 },
    { y: 0, duration: 0.42, ease: 'bounce.out' },
  )
  gsap.fromTo(
    slot.chocolateMesh.scale,
    { x: 0.82, y: 0.82, z: 0.82 },
    { x: 1, y: 1, z: 1, duration: 0.35, ease: 'back.out(2)' },
  )
}

function zoomCameraStep(direction: 1 | -1) {
  if (!camera || !controls) return
  userInteractedSinceCameraMove = true
  const offset = camera.position.clone().sub(controls.target)
  const factor = direction > 0 ? 0.82 : 1.22
  const nextLen = Math.max(1.35, Math.min(10.5, offset.length() * factor))
  offset.setLength(nextLen)
  const dest = controls.target.clone().add(offset)
  gsap.to(camera.position, {
    x: dest.x,
    y: dest.y,
    z: dest.z,
    duration: 0.4,
    ease: 'power2.out',
    onUpdate: () => controls?.update(),
  })
}

function resetCameraView() {
  boxStore.resetCamera()
  animateCameraToPose(false)
}

// ── Reactive Store Watchers (Live 3D Updates without rebuilding WebGL!) ─────
watch(
  () => boxStore.selectedBoxModelId,
  () => {
    void loadCurrentBoxModel(false)
  },
)

watch(
  () => [boxStore.activeStep, boxStore.cameraPreset.viewMode],
  () => {
    applyBoxOpenState(false)
    animateCameraToPose(false)
  },
)

watch(
  () => boxStore.selectedOuterColorId,
  () => {
    if (!currentBox) return
    void currentBox.updateOuterColor(
      boxStore.selectedOuterColor,
      boxStore.selectedBoxModel,
      boxStore.lidText,
    )
    if (currentBox.style === 'chest-hinged') {
      void currentBox.updateLidArtwork(
        boxStore.activeCoverImageUrl,
        boxStore.selectedOuterColor,
        boxStore.coverImageOpacity,
        boxStore.coverImageFit,
        boxStore.lidText,
      )
    }
  },
)

watch(
  () => boxStore.selectedInnerColorId,
  () => {
    if (!currentBox) return
    const isPlaying =
      Boolean(boxStore.selectedMusic) &&
      audioStore.playingTrackId === boxStore.selectedMusic?.id &&
      audioStore.isPlaying
    void currentBox.updateInnerColor(
      boxStore.selectedInnerColor,
      boxStore.selectedBoxModel,
      boxStore.selectedMusic,
      isPlaying,
    )
  },
)

watch(
  () => [
    boxStore.activeCoverImageUrl,
    boxStore.coverImageOpacity,
    boxStore.coverImageFit,
  ],
  () => {
    if (!currentBox || currentBox.style !== 'chest-hinged') return
    void currentBox.updateLidArtwork(
      boxStore.activeCoverImageUrl,
      boxStore.selectedOuterColor,
      boxStore.coverImageOpacity,
      boxStore.coverImageFit,
      boxStore.lidText,
    )
  },
)

watch(
  () => [
    boxStore.lidText.enabled,
    boxStore.lidText.title,
    boxStore.lidText.subtitle,
    boxStore.lidText.dedication,
    boxStore.lidText.fontFamily,
    boxStore.lidText.colorId,
    boxStore.lidText.position,
  ],
  () => {
    if (!currentBox) return
    if (currentBox.style === 'chest-hinged') {
      void currentBox.updateLidArtwork(
        boxStore.activeCoverImageUrl,
        boxStore.selectedOuterColor,
        boxStore.coverImageOpacity,
        boxStore.coverImageFit,
        boxStore.lidText,
      )
    } else {
      void currentBox.updateSleeveLid(
        boxStore.selectedBoxModel,
        boxStore.selectedOuterColor,
        boxStore.lidText,
      )
    }
  },
)

watch(
  () => [
    boxStore.slotChocolateIds.slice(),
    boxStore.chocolates.map(getChocolateVisualKey).join('||'),
  ],
  () => {
    if (!currentBox) return
    void currentBox.syncChocolates(boxStore.slotChocolateIds, boxStore.chocolates)
  },
)

watch(
  () => [
    boxStore.selectedMusicId,
    audioStore.playingTrackId,
    audioStore.isPlaying,
  ],
  () => {
    if (!currentBox || currentBox.style !== 'chest-hinged') return
    const isPlaying =
      Boolean(boxStore.selectedMusic) &&
      audioStore.playingTrackId === boxStore.selectedMusic?.id &&
      audioStore.isPlaying
    void currentBox.updateChestInnerLid(
      boxStore.selectedInnerColor,
      boxStore.selectedMusic,
      isPlaying,
    )
  },
)

onMounted(() => {
  initThree()
  if (canvasHostRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(canvasHostRef.value)
  }
})

onBeforeUnmount(() => {
  isDisposed = true
  cancelAnimationFrame(rafId)
  activeCameraTween?.kill()
  activeTargetTween?.kill()
  resizeObserver?.disconnect()
  controls?.dispose()
  if (currentBox) {
    currentBox.dispose()
    currentBox = null
  }
  floorTex?.dispose()
  envTarget?.dispose()
  pmrem?.dispose()
  if (renderer) {
    renderer.dispose()
    renderer.domElement.remove()
    renderer = null
  }
})
</script>

<template>
  <div
    ref="stageRef"
    class="studio-backdrop relative flex h-full w-full flex-col items-center justify-center overflow-hidden select-none"
  >
    <!-- Live Real-Time 3D WebGL Canvas -->
    <div
      ref="canvasHostRef"
      class="absolute inset-0 h-full w-full touch-none"
      @pointermove="handlePointerMove"
      @pointerdown="handlePointerDown"
      @pointerup="handlePointerUp"
      @pointerleave="handlePointerLeave"
    />

    <!-- Subtle loading shimmer only while switching models -->
    <Transition
      enter-active-class="transition duration-200"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-300"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isLoadingModel"
        class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-ivory/35 backdrop-blur-[2px]"
      >
        <div
          class="inline-flex items-center gap-2.5 rounded-full border border-gold/30 bg-white/90 px-4 py-2 text-xs font-medium text-emerald-deep shadow-sm"
        >
          <span class="h-2.5 w-2.5 animate-pulse rounded-full bg-gold" />
          <span>3D qutu hazırlanır…</span>
        </div>
      </div>
    </Transition>

    <!-- Dynamic 3D Slot Hover Tooltip -->
    <div
      v-if="hoverTip.visible"
      class="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-[135%] rounded-full border border-gold/35 bg-white/95 px-3 py-1 text-[11px] font-medium whitespace-nowrap text-emerald-deep shadow-md backdrop-blur-md"
      :style="{ left: `${hoverTip.x}px`, top: `${hoverTip.y}px` }"
    >
      {{ hoverTip.text }}
    </div>

    <!-- Top-left live camera focus indicator -->
    <div class="pointer-events-none absolute top-4 left-4 z-20 flex flex-col gap-1 sm:top-5 sm:left-6">
      <div
        class="inline-flex w-fit items-center gap-2 rounded-full border border-gold/30 bg-white/85 px-3.5 py-1.5 text-[11px] font-semibold text-emerald-deep shadow-sm backdrop-blur-md"
      >
        <ZoomIn class="h-3.5 w-3.5 text-gold-deep" />
        <span>{{ boxStore.cameraPreset.label }} · {{ model.shortName }}</span>
      </div>
      <p class="hidden max-w-[300px] pl-1 text-[11px] text-ink-muted sm:block">
        {{ boxStore.cameraPreset.hint }}
      </p>
    </div>

    <!-- Top-right dimensions & capability badge -->
    <div
      class="pointer-events-none absolute top-4 right-4 z-20 hidden rounded-full border border-gold/25 bg-white/80 px-3 py-1.5 text-[10px] font-medium tracking-[0.08em] text-ink-muted uppercase shadow-sm backdrop-blur-md md:flex md:items-center md:gap-2"
    >
      <span class="h-1.5 w-1.5 rounded-full bg-gold" />
      {{ model.physicalWidthCm }} × {{ model.physicalHeightCm }} × {{ model.physicalDepthCm }} sm ·
      <template v-if="model.tier === 'luxury'">Musiqili · Qapaq şəkilli · Kartsız</template>
      <template v-else>Standart · {{ boxStore.totalSlots }} şokolad</template>
    </div>

    <!-- Subtle 3D orbit hint pill -->
    <div
      class="pointer-events-none absolute bottom-[62px] left-1/2 z-20 hidden -translate-x-1/2 items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1 text-[10px] font-medium text-ink-muted backdrop-blur-sm sm:inline-flex"
    >
      <Move3d class="h-3 w-3 text-gold-deep" />
      <span>360° fırlatmaq üçün sürükləyin · böyütmək üçün sürüşdürün</span>
    </div>

    <!-- Bottom Floating View Controls -->
    <div
      class="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-gold/30 bg-white/90 p-1 shadow-[0_10px_30px_-10px_rgba(11,51,40,0.2)] backdrop-blur-md sm:bottom-5"
    >
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition"
        :class="
          !isOpen
            ? 'emerald-luxury-bg text-white shadow-sm'
            : 'text-emerald-deep/75 hover:bg-emerald-soft'
        "
        @click="boxStore.setManualView('closed')"
      >
        <Box class="h-3.5 w-3.5" />
        <span>Qapaq</span>
      </button>

      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition"
        :class="
          isOpen
            ? 'emerald-luxury-bg text-white shadow-sm'
            : 'text-emerald-deep/75 hover:bg-emerald-soft'
        "
        @click="boxStore.setManualView('open')"
      >
        <BookOpen class="h-3.5 w-3.5" />
        <span>İçəri</span>
      </button>

      <div class="mx-1 h-4 w-[1px] bg-gold/25" />

      <button
        type="button"
        class="flex h-7 w-7 items-center justify-center rounded-full text-emerald-deep/75 transition hover:bg-emerald-soft"
        title="Uzaqlaşdır"
        @click="zoomCameraStep(-1)"
      >
        <Minus class="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        class="flex h-7 w-7 items-center justify-center rounded-full text-emerald-deep/75 transition hover:bg-emerald-soft"
        title="Yaxınlaşdır"
        @click="zoomCameraStep(1)"
      >
        <Plus class="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        class="flex h-7 w-7 items-center justify-center rounded-full text-emerald-deep/75 transition hover:bg-emerald-soft"
        title="Avtomatik kameraya qaytar"
        @click="resetCameraView"
      >
        <RotateCcw class="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
</template>
