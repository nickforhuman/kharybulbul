<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { Box, Grid, RotateCcw, Sparkles } from '@lucide/vue'
import {
  generatePreviewChocolateAsset,
  type Generated3dStats,
} from '@/components/box/three/chocolate3dGenerator'
import {
  getChocolateMaterial,
  getPngChocolateMaterials,
} from '@/components/box/three/textures'
import { getChocolateVisualKey } from '@/services/chocolateCatalog'
import type { ChocolateOption } from '@/types/box'

const props = defineProps<{
  chocolate: ChocolateOption
}>()

const hostRef = ref<HTMLElement | null>(null)
const isGenerating = ref(false)
const wireframe = ref(false)
const backdrop = ref<'ivory' | 'gold' | 'velvet'>('ivory')
const stats = ref<Generated3dStats | null>(null)

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let controls: OrbitControls | null = null
let pmrem: THREE.PMREMGenerator | null = null
let envTarget: THREE.WebGLRenderTarget | null = null
let modelGroup: THREE.Group | null = null
let pedestalMesh: THREE.Mesh | null = null
let rafId = 0
let resizeObserver: ResizeObserver | null = null
let buildToken = 0
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let disposed = false
let userInteracted = false
let ownedDisposables: Array<{ dispose: () => void }> = []

const backdropStyles = {
  ivory: {
    bg: 'radial-gradient(circle at 50% 35%, #ffffff 0%, #f4f0e7 68%, #e8e1d3 100%)',
    pedestal: '#e4dac6',
    pedestalMetal: 0.08,
    pedestalRough: 0.85,
  },
  gold: {
    bg: 'radial-gradient(circle at 50% 35%, #f2dc96 0%, #be9434 62%, #7d5b14 100%)',
    pedestal: '#cfa642',
    pedestalMetal: 0.78,
    pedestalRough: 0.28,
  },
  velvet: {
    bg: 'radial-gradient(circle at 50% 35%, #2b2723 0%, #171412 72%, #0e0c0a 100%)',
    pedestal: '#1c1815',
    pedestalMetal: 0.05,
    pedestalRough: 0.94,
  },
}

function clearOwnedResources() {
  for (const d of ownedDisposables) {
    try {
      d.dispose()
    } catch {
      // ignore
    }
  }
  ownedDisposables = []
}

function removeCurrentModel() {
  if (!scene || !modelGroup) return
  scene.remove(modelGroup)
  modelGroup = null
  clearOwnedResources()
}

function applyWireframe() {
  if (!modelGroup) return
  modelGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      mats.forEach((m) => {
        if ('wireframe' in m) {
          ;(m as THREE.MeshPhysicalMaterial).wireframe = wireframe.value
          m.needsUpdate = true
        }
      })
    }
  })
}

function applyBackdrop() {
  if (!pedestalMesh) return
  const preset = backdropStyles[backdrop.value]
  const mat = pedestalMesh.material as THREE.MeshStandardMaterial
  mat.color.set(preset.pedestal)
  mat.metalness = preset.pedestalMetal
  mat.roughness = preset.pedestalRough
  mat.needsUpdate = true
}

function resetCamera() {
  if (!camera || !controls) return
  userInteracted = false
  camera.position.set(1.35, 1.35, 1.85)
  controls.target.set(0, 0.24, 0)
  controls.update()
}

async function rebuildModel() {
  if (!scene || disposed) return
  if (!props.chocolate.imageUrl) {
    removeCurrentModel()
    stats.value = null
    return
  }

  const token = ++buildToken
  isGenerating.value = true

  try {
    const ch = { ...props.chocolate }
    const mode = ch.renderMode ?? 'auto-3d'
    const holder = new THREE.Group()

    if (mode === 'auto-3d' || mode === 'auto') {
      const asset = await generatePreviewChocolateAsset(ch)
      if (disposed || token !== buildToken) {
        asset.topGeometry.dispose()
        asset.sideGeometry.dispose()
        asset.topMaterial.map?.dispose()
        asset.topMaterial.bumpMap?.dispose()
        asset.topMaterial.dispose()
        asset.sideMaterial.dispose()
        return
      }

      ownedDisposables.push(
        asset.topGeometry,
        asset.sideGeometry,
        asset.topMaterial,
        asset.sideMaterial,
      )
      if (asset.topMaterial.map) ownedDisposables.push(asset.topMaterial.map)
      if (asset.topMaterial.bumpMap) ownedDisposables.push(asset.topMaterial.bumpMap)

      const userScale = Math.max(0.65, Math.min(1.45, ch.imageScale ?? 1.0))
      const topMesh = new THREE.Mesh(asset.topGeometry, asset.topMaterial)
      topMesh.castShadow = true
      topMesh.receiveShadow = true
      const sideMesh = new THREE.Mesh(asset.sideGeometry, asset.sideMaterial)
      sideMesh.castShadow = true
      sideMesh.receiveShadow = true

      holder.add(sideMesh)
      holder.add(topMesh)
      holder.scale.set(1.15 * userScale, 1.08 * userScale, 1.15 * userScale)
      stats.value = asset.stats
    } else if (mode === 'png-cutout') {
      const bundle = await getPngChocolateMaterials(ch)
      if (disposed || token !== buildToken) return
      const userScale = Math.max(0.65, Math.min(1.45, ch.imageScale ?? 1.0))
      const size = 1.08 * userScale
      const totalHeight = Math.max(0.18, Math.min(0.85, ch.thickness ?? 0.44)) * 0.62
      const planeGeo = new THREE.PlaneGeometry(size, size)
      ownedDisposables.push(planeGeo)
      const sliceCount = 8
      for (let i = 0; i < sliceCount; i++) {
        const t = i / (sliceCount - 1)
        const isTop = i === sliceCount - 1
        const mesh = new THREE.Mesh(
          planeGeo,
          isTop ? bundle.topMaterial : bundle.sideMaterial,
        )
        mesh.rotation.x = -Math.PI / 2
        mesh.position.y = t * totalHeight
        mesh.castShadow = isTop || i === 0
        mesh.receiveShadow = isTop
        holder.add(mesh)
      }
      stats.value = {
        vertexCount: sliceCount * 4,
        triangleCount: sliceCount * 2,
        detectedBg: 'transparent',
        bgRemoved: false,
        dominantHex: ch.accentHex,
      }
    } else {
      // Classic dome preview
      const mat = await getChocolateMaterial(ch)
      if (disposed || token !== buildToken) return
      const domeGeo = new THREE.SphereGeometry(0.5, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.56)
      const pos = domeGeo.attributes.position as THREE.BufferAttribute
      const uv = domeGeo.attributes.uv as THREE.BufferAttribute
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, 0.5 + pos.getX(i), 0.5 - pos.getZ(i))
      }
      uv.needsUpdate = true
      ownedDisposables.push(domeGeo)
      const mesh = new THREE.Mesh(domeGeo, mat)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.scale.set(1.05, 0.92, 1.05)
      holder.add(mesh)
      stats.value = {
        vertexCount: pos.count,
        triangleCount: domeGeo.index ? Math.round(domeGeo.index.count / 3) : 0,
        detectedBg: 'mixed',
        bgRemoved: false,
        dominantHex: ch.accentHex,
      }
    }

    removeCurrentModel()
    modelGroup = holder
    modelGroup.position.y = 0.02
    scene.add(modelGroup)
    applyWireframe()
  } finally {
    if (token === buildToken) {
      isGenerating.value = false
    }
  }
}

function scheduleRebuild() {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    void rebuildModel()
  }, 120)
}

function initScene() {
  if (!hostRef.value) return
  const host = hostRef.value
  const w = Math.max(1, host.clientWidth)
  const h = Math.max(1, host.clientHeight)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(w, h)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.outputColorSpace = THREE.SRGBColorSpace
  host.appendChild(renderer.domElement)

  scene = new THREE.Scene()
  pmrem = new THREE.PMREMGenerator(renderer)
  envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envTarget.texture

  camera = new THREE.PerspectiveCamera(34, w / h, 0.08, 25)
  camera.position.set(1.35, 1.35, 1.85)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.enablePan = false
  controls.minDistance = 0.9
  controls.maxDistance = 4.2
  controls.target.set(0, 0.24, 0)
  controls.addEventListener('start', () => {
    userInteracted = true
  })

  // Studio 3-point lighting
  scene.add(new THREE.HemisphereLight('#fffdf8', '#c8bfa9', 0.95))

  const keyLight = new THREE.DirectionalLight('#fff6e5', 2.2)
  keyLight.position.set(3.2, 5.2, 3.6)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.camera.near = 0.5
  keyLight.shadow.camera.far = 14
  const d = 1.6
  keyLight.shadow.camera.left = -d
  keyLight.shadow.camera.right = d
  keyLight.shadow.camera.top = d
  keyLight.shadow.camera.bottom = -d
  keyLight.shadow.bias = -0.0005
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight('#ffe4b0', 1.15)
  rimLight.position.set(-2.5, 3.2, -3.2)
  scene.add(rimLight)

  // Subtle turntable pedestal
  const pedMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(backdropStyles.ivory.pedestal),
    roughness: 0.85,
    metalness: 0.08,
  })
  pedestalMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.9, 0.04, 48), pedMat)
  pedestalMesh.position.y = -0.005
  pedestalMesh.receiveShadow = true
  scene.add(pedestalMesh)
  applyBackdrop()

  const tick = () => {
    if (disposed) return
    rafId = requestAnimationFrame(tick)
    if (modelGroup && !userInteracted) {
      modelGroup.rotation.y += 0.007
    }
    controls?.update()
    if (renderer && scene && camera) {
      renderer.render(scene, camera)
    }
  }
  tick()

  void rebuildModel()
}

function handleResize() {
  if (!hostRef.value || !renderer || !camera) return
  const w = Math.max(1, hostRef.value.clientWidth)
  const h = Math.max(1, hostRef.value.clientHeight)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h)
}

watch(
  () => getChocolateVisualKey(props.chocolate),
  () => scheduleRebuild(),
)

watch(wireframe, applyWireframe)
watch(backdrop, applyBackdrop)

onMounted(() => {
  initScene()
  if (hostRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(hostRef.value)
  }
})

onBeforeUnmount(() => {
  disposed = true
  if (debounceTimer) clearTimeout(debounceTimer)
  cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
  controls?.dispose()
  removeCurrentModel()
  if (pedestalMesh) {
    pedestalMesh.geometry.dispose()
    ;(pedestalMesh.material as THREE.Material).dispose()
  }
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
  <div class="space-y-2.5">
    <div
      class="relative h-[268px] w-full overflow-hidden rounded-2xl border border-gold/30 shadow-inner transition-all duration-300"
      :style="{ background: backdropStyles[backdrop].bg }"
    >
      <div ref="hostRef" class="h-full w-full cursor-grab active:cursor-grabbing" />

      <!-- Empty state when no image uploaded yet -->
      <div
        v-if="!chocolate.imageUrl"
        class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-center px-6"
      >
        <div
          class="flex h-12 w-12 items-center justify-center rounded-full border border-gold/35 bg-white/80 text-gold-deep"
        >
          <Box class="h-5 w-5" />
        </div>
        <p class="text-xs font-semibold text-emerald-deep">
          Avtomatik 3D Model Önizləmə
        </p>
        <p class="text-[11px] text-ink-muted">
          Şəkil yüklədikdə şokolad avtomatik 3D model kimi burada yaranacaq
        </p>
      </div>

      <!-- Generating shimmer -->
      <div
        v-if="isGenerating"
        class="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/45 backdrop-blur-[1px]"
      >
        <div
          class="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-white/95 px-3.5 py-1.5 text-[11px] font-semibold text-emerald-deep shadow-sm"
        >
          <Sparkles class="h-3.5 w-3.5 animate-pulse text-gold-deep" />
          <span>3D model yaradılır…</span>
        </div>
      </div>

      <!-- Top-left badge -->
      <div
        v-if="chocolate.imageUrl"
        class="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-emerald-deep backdrop-blur-sm"
      >
        <span class="h-1.5 w-1.5 rounded-full bg-emerald-primary" />
        <span>
          {{
            chocolate.renderMode === 'dome'
              ? '3D Günbəz'
              : chocolate.renderMode === 'png-cutout'
                ? 'PNG Qatlı 3D'
                : 'Avto 3D Model'
          }}
        </span>
      </div>

      <!-- Top-right quick controls -->
      <div v-if="chocolate.imageUrl" class="absolute top-2.5 right-2.5 flex items-center gap-1">
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded-full border transition backdrop-blur-sm"
          :class="
            wireframe
              ? 'border-gold bg-emerald-deep text-gold-light'
              : 'border-gold/30 bg-white/88 text-emerald-deep hover:border-gold'
          "
          title="3D Tor (Wireframe)"
          @click="wireframe = !wireframe"
        >
          <Grid class="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded-full border border-gold/30 bg-white/88 text-emerald-deep transition hover:border-gold backdrop-blur-sm"
          title="Kameranı sıfırla"
          @click="resetCamera"
        >
          <RotateCcw class="h-3.5 w-3.5" />
        </button>
      </div>

      <!-- Bottom-left generated mesh stats -->
      <div
        v-if="stats && chocolate.imageUrl"
        class="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm"
      >
        {{ stats.triangleCount.toLocaleString('en-US') }} üçbucaq
        <span v-if="stats.bgRemoved"> · Fon silindi</span>
      </div>
    </div>

    <!-- Backdrop Switcher -->
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-1">
        <button
          v-for="item in [
            { id: 'ivory', label: 'Açıq' },
            { id: 'gold', label: 'Qızılı' },
            { id: 'velvet', label: 'Məxmər' },
          ] as const"
          :key="item.id"
          type="button"
          class="rounded-full border px-2.5 py-1 text-[10px] font-semibold transition"
          :class="
            backdrop === item.id
              ? 'border-gold bg-emerald-deep text-gold-light'
              : 'border-gold/25 bg-ivory text-ink-muted hover:border-gold/60'
          "
          @click="backdrop = item.id"
        >
          {{ item.label }}
        </button>
      </div>
      <span class="text-[10px] text-ink-muted">360° çevirmək üçün sürükləyin</span>
    </div>
  </div>
</template>
