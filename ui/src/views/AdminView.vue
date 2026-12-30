<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  CheckCircle2,
  ChevronLeft,
  Cookie,
  Download,
  Eye,
  EyeOff,
  FileImage,
  Gift,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from '@lucide/vue'
import AdminReadySetsTab from '@/components/admin/AdminReadySetsTab.vue'
import Chocolate3DPreview from '@/components/admin/Chocolate3DPreview.vue'
import BrandLogo from '@/components/common/BrandLogo.vue'
import GoldButton from '@/components/common/GoldButton.vue'
import {
  createChocolateSlug,
  formatBytes,
  isAuto3dChocolate,
  isPngCutoutChocolate,
  processChocolateImageFile,
  type ProcessedChocolateImageResult,
} from '@/services/chocolateCatalog'
import { useBoxStore } from '@/stores/boxStore'
import type {
  ChocolateBaseShape,
  ChocolateBgRemoval,
  ChocolateFinish,
  ChocolateOption,
  ChocolateRenderMode,
  ChocolateShape,
} from '@/types/box'
import { formatAzn } from '@/utils/formatOrder'

const router = useRouter()
const boxStore = useBoxStore()

const activeTab = ref<'chocolates' | 'ready-sets'>('chocolates')

const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const isProcessingImage = ref(false)
const uploadError = ref('')
const statusToast = ref('')
const trimPadding = ref(true)
const editingId = ref<string | null>(null)
const lastProcessedMeta = ref<ProcessedChocolateImageResult | null>(null)
const rawUploadedFile = ref<File | null>(null)

const categoryLabels: Record<ChocolateOption['category'], string> = {
  dark: 'Tünd (Bitter)',
  milk: 'Südlü',
  white: 'Ağ',
  nut: 'Fındıq / Qoz',
  fruit: 'Meyvəli',
}

const finishLabels: Record<ChocolateFinish, string> = {
  glossy: 'Parlaq (Qanaş)',
  nutty: 'Teksturalı (Püstə/Roşer)',
  matte: 'Mat (Truffle)',
}

const renderModeLabels: Record<ChocolateRenderMode, string> = {
  'auto-3d': 'Avto 3D Model (Şəkildən)',
  'png-cutout': 'PNG Qatlı (3D kəsim)',
  dome: '3D Günbəz (Dairəvi)',
  auto: 'Avtomatik (3D)',
}

const bgRemovalLabels: Record<ChocolateBgRemoval, string> = {
  auto: 'Avtomatik aşkarla',
  dark: 'Tünd fonu sil',
  light: 'Açıq fonu sil',
  none: 'Fona toxunma',
}

const baseShapeLabels: Record<ChocolateBaseShape, string> = {
  auto: 'Avto (Şəkil konturu)',
  'rounded-square': 'Kvadrat praline',
  circle: 'Yumru bonbon',
  oval: 'Oval forma',
}

const form = reactive({
  name: '',
  flavorNotes: '',
  category: 'dark' as ChocolateOption['category'],
  weightGrams: 17,
  price: 4.2,
  ingredients: '',
  accentHex: '#6b4d3d',
  imageUrl: '',
  imageFormat: 'png' as 'png' | 'jpg' | 'webp',
  hasTransparency: false,
  renderMode: 'auto-3d' as ChocolateRenderMode,
  shape: 'truffle' as ChocolateShape,
  finish: 'glossy' as ChocolateFinish,
  thickness: 0.54,
  reliefStrength: 0.72,
  bevel: 0.48,
  bgRemoval: 'auto' as ChocolateBgRemoval,
  bgThreshold: 32,
  baseShape: 'auto' as ChocolateBaseShape,
  imageScale: 1.0,
  isActive: true,
})

const activeCount = computed(() => boxStore.activeChocolates.length)
const auto3dCount = computed(() => boxStore.chocolates.filter(isAuto3dChocolate).length)
const isEditing = computed(() => editingId.value !== null)
const canSave = computed(
  () =>
    form.name.trim().length >= 2 &&
    Boolean(form.imageUrl) &&
    Number(form.price) >= 0 &&
    Number(form.weightGrams) > 0,
)

const previewIsPngCutout = computed(
  () =>
    form.renderMode === 'png-cutout' ||
    (form.renderMode !== 'dome' && (form.hasTransparency || form.imageFormat === 'png')),
)

const previewChocolateModel = computed<ChocolateOption>(() => ({
  id: editingId.value ?? 'admin-preview',
  name: form.name.trim() || 'Yeni şokolad',
  flavorNotes: form.flavorNotes.trim(),
  category: form.category,
  weightGrams: Number(form.weightGrams) || 17,
  price: Number(form.price) || 0,
  imageUrl: form.imageUrl,
  imageFormat: form.imageFormat,
  hasTransparency: form.hasTransparency,
  renderMode: form.renderMode,
  shape: form.shape,
  finish: form.finish,
  thickness: Number(form.thickness),
  reliefStrength: Number(form.reliefStrength),
  bevel: Number(form.bevel),
  bgRemoval: form.bgRemoval,
  bgThreshold: Number(form.bgThreshold),
  baseShape: form.baseShape,
  imageScale: Number(form.imageScale),
  accentHex: form.accentHex,
  ingredients: form.ingredients.trim(),
  isActive: form.isActive,
}))

let toastTimer: ReturnType<typeof setTimeout> | null = null
function showToast(message: string) {
  statusToast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    statusToast.value = ''
  }, 3200)
}

function resetForm() {
  editingId.value = null
  lastProcessedMeta.value = null
  rawUploadedFile.value = null
  uploadError.value = ''
  form.name = ''
  form.flavorNotes = ''
  form.category = 'dark'
  form.weightGrams = 17
  form.price = 4.2
  form.ingredients = ''
  form.accentHex = '#6b4d3d'
  form.imageUrl = ''
  form.imageFormat = 'png'
  form.hasTransparency = false
  form.renderMode = 'auto-3d'
  form.shape = 'truffle'
  form.finish = 'glossy'
  form.thickness = 0.54
  form.reliefStrength = 0.72
  form.bevel = 0.48
  form.bgRemoval = 'auto'
  form.bgThreshold = 32
  form.baseShape = 'auto'
  form.imageScale = 1.0
  form.isActive = true
}

function startEdit(ch: ChocolateOption) {
  editingId.value = ch.id
  lastProcessedMeta.value = null
  rawUploadedFile.value = null
  uploadError.value = ''
  form.name = ch.name
  form.flavorNotes = ch.flavorNotes
  form.category = ch.category
  form.weightGrams = ch.weightGrams
  form.price = ch.price
  form.ingredients = ch.ingredients
  form.accentHex = ch.accentHex
  form.imageUrl = ch.imageUrl
  form.imageFormat = ch.imageFormat ?? (isPngCutoutChocolate(ch) ? 'png' : 'jpg')
  form.hasTransparency = ch.hasTransparency ?? isPngCutoutChocolate(ch)
  form.renderMode = ch.renderMode ?? 'auto-3d'
  form.shape = ch.shape ?? 'truffle'
  form.finish = ch.finish ?? 'glossy'
  form.thickness = ch.thickness ?? 0.54
  form.reliefStrength = ch.reliefStrength ?? 0.72
  form.bevel = ch.bevel ?? 0.48
  form.bgRemoval = ch.bgRemoval ?? (ch.hasTransparency ? 'none' : 'auto')
  form.bgThreshold = ch.bgThreshold ?? 32
  form.baseShape = ch.baseShape ?? 'auto'
  form.imageScale = ch.imageScale ?? 1.0
  form.isActive = ch.isActive !== false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function handleImageFile(file: File | undefined) {
  if (!file) return
  uploadError.value = ''
  isProcessingImage.value = true
  rawUploadedFile.value = file
  try {
    const result = await processChocolateImageFile(file, {
      trimTransparentPadding: trimPadding.value,
      bgRemoval: form.bgRemoval,
      bgThreshold: form.bgThreshold,
    })
    lastProcessedMeta.value = result
    form.imageUrl = result.dataUrl
    form.imageFormat = result.format
    form.hasTransparency = result.hasTransparency
    form.renderMode = 'auto-3d'
    form.accentHex = result.dominantHex
    form.imageScale = 1.0

    // Helpful auto-name suggestion from filename when adding a new chocolate
    if (!form.name.trim()) {
      const cleaned = file.name
        .replace(/-Photoroom/gi, '')
        .replace(/\.jpg\.jpeg$/i, '')
        .replace(/\.(png|jpe?g|webp)$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim()
      if (cleaned) {
        form.name = cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
      }
    }
  } catch (err) {
    uploadError.value =
      err instanceof Error ? err.message : 'Şəkil emal edilərkən xəta baş verdi.'
  } finally {
    isProcessingImage.value = false
  }
}

async function reprocessUploadedFile() {
  if (!rawUploadedFile.value) return
  await handleImageFile(rawUploadedFile.value)
}

function onFileInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  void handleImageFile(input.files?.[0])
  input.value = ''
}

function onDrop(event: DragEvent) {
  isDragging.value = false
  void handleImageFile(event.dataTransfer?.files?.[0])
}

async function submitForm() {
  if (!canSave.value) return
  const payload: Omit<ChocolateOption, 'id'> = {
    name: form.name.trim(),
    flavorNotes: form.flavorNotes.trim() || 'Əl işi şokolad seçimi',
    category: form.category,
    weightGrams: Number(form.weightGrams) || 17,
    price: Number(Number(form.price).toFixed(2)),
    ingredients: form.ingredients.trim() || 'Şokolad, kakao yağı',
    accentHex: form.accentHex,
    imageUrl: form.imageUrl,
    imageFormat: form.imageFormat,
    hasTransparency: form.hasTransparency,
    renderMode: form.renderMode,
    shape: form.shape,
    finish: form.finish,
    thickness: Number(form.thickness),
    reliefStrength: Number(form.reliefStrength),
    bevel: Number(form.bevel),
    bgRemoval: form.bgRemoval,
    bgThreshold: Number(form.bgThreshold),
    baseShape: form.baseShape,
    imageScale: Number(form.imageScale),
    isActive: form.isActive,
    isDemo: false,
  }

  if (editingId.value) {
    await boxStore.updateChocolate(editingId.value, payload)
    showToast(`"${payload.name}" 3D modeli yeniləndi`)
  } else {
    const id = createChocolateSlug(payload.name)
    await boxStore.addChocolate({
      id,
      ...payload,
      createdAt: new Date().toISOString(),
    })
    showToast(`"${payload.name}" 3D model olaraq kataloqa əlavə edildi`)
  }

  resetForm()
}

async function handleDelete(ch: ChocolateOption) {
  await boxStore.deleteChocolate(ch.id)
  if (editingId.value === ch.id) resetForm()
  showToast(`"${ch.name}" silindi`)
}

async function handleResetDemo() {
  await boxStore.resetChocolatesToDemo()
  resetForm()
  showToast('Demo şokolad kataloqu bərpa edildi')
}

function exportCatalogJson() {
  const isSets = activeTab.value === 'ready-sets'
  const data = isSets ? boxStore.readyBoxSets : boxStore.chocolates
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = isSets ? 'kharybulbul-ready-sets.json' : 'kharybulbul-chocolates.json'
  a.click()
  URL.revokeObjectURL(url)
  showToast(
    isSets
      ? 'Hazır setlər JSON formatında yükləndi'
      : 'Kataloq JSON formatında yükləndi',
  )
}
</script>

<template>
  <div class="min-h-svh bg-ivory text-emerald-deep">
    <!-- Top Admin Header -->
    <header
      class="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-gold/25 bg-white/95 px-4 backdrop-blur-md sm:px-6"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-gold/30 bg-ivory text-emerald-deep transition hover:border-gold hover:bg-gold-pale/50"
          title="Qutu dizaynerinə qayıt"
          @click="router.push('/dizayn')"
        >
          <ChevronLeft class="h-4 w-4" />
        </button>
        <BrandLogo size="sm" />
        <span
          class="hidden rounded-full border border-gold/35 bg-gold-pale/60 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-gold-deep uppercase sm:inline-flex"
        >
          Admin Panel
        </span>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-white px-3 py-1.5 text-xs font-medium text-emerald-deep transition hover:border-gold hover:bg-gold-pale/40"
          @click="exportCatalogJson"
        >
          <Download class="h-3.5 w-3.5 text-gold-deep" />
          <span class="hidden sm:inline">JSON İxrac</span>
        </button>
        <GoldButton variant="emerald" size="sm" @click="router.push('/dizayn')">
          <span>Dizaynerdə Bax</span>
        </GoldButton>
      </div>
    </header>

    <!-- Status Toast -->
    <Transition
      enter-active-class="transition duration-250 ease-out"
      enter-from-class="opacity-0 -translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="statusToast"
        class="fixed top-20 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-gold/40 bg-emerald-deep px-4 py-2 text-xs font-medium text-white shadow-lg"
      >
        <CheckCircle2 class="h-4 w-4 text-gold-light" />
        <span>{{ statusToast }}</span>
      </div>
    </Transition>

    <main class="mx-auto max-w-6xl space-y-8 px-4 py-7 sm:px-6 lg:py-9">
      <!-- Admin Section Tabs -->
      <nav
        class="inline-flex flex-wrap items-center gap-1.5 rounded-2xl border border-gold/25 bg-white p-1.5 shadow-sm"
        aria-label="Admin bölmələri"
      >
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition"
          :class="
            activeTab === 'chocolates'
              ? 'emerald-luxury-bg text-white shadow-sm'
              : 'text-ink-muted hover:bg-alabaster hover:text-emerald-deep'
          "
          @click="activeTab = 'chocolates'"
        >
          <Cookie class="h-3.5 w-3.5" :class="activeTab === 'chocolates' ? 'text-gold-light' : ''" />
          <span>Şokolad Kataloqu</span>
          <span
            class="rounded-full px-1.5 py-0.5 text-[10px]"
            :class="activeTab === 'chocolates' ? 'bg-white/15 text-white' : 'bg-gold-pale text-gold-deep'"
          >
            {{ boxStore.chocolates.length }}
          </span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition"
          :class="
            activeTab === 'ready-sets'
              ? 'emerald-luxury-bg text-white shadow-sm'
              : 'text-ink-muted hover:bg-alabaster hover:text-emerald-deep'
          "
          @click="activeTab = 'ready-sets'"
        >
          <Gift class="h-3.5 w-3.5" :class="activeTab === 'ready-sets' ? 'text-gold-light' : ''" />
          <span>Hazır Qutu Setləri</span>
          <span
            class="rounded-full px-1.5 py-0.5 text-[10px]"
            :class="activeTab === 'ready-sets' ? 'bg-white/15 text-white' : 'bg-gold-pale text-gold-deep'"
          >
            {{ boxStore.readyBoxSets.length }}
          </span>
        </button>
      </nav>

      <AdminReadySetsTab v-if="activeTab === 'ready-sets'" @toast="showToast" />

      <template v-else>
      <!-- Page Title & Stats -->
      <section class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p class="text-[10px] font-semibold tracking-[0.22em] text-gold-deep uppercase">
            Şokolad Kataloqu İdarəetməsi
          </p>
          <h1 class="mt-1 font-display text-2xl font-semibold text-emerald-deep sm:text-3xl">
            Şokolad Şəkli Yüklə — Avtomatik 3D Model Yaransın
          </h1>
          <p class="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-muted sm:text-sm">
            İstənilən <strong>PNG, JPG və ya WebP</strong> şokolad şəklini yükləyin. Sistem
            arxa planı avtomatik təmizləyir, relyefli <strong>3D model</strong> yaradır və
            seçimlər siyahısına əlavə edir.
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-2.5">
          <div class="rounded-2xl border border-gold/25 bg-white px-3.5 py-2 text-center">
            <p class="font-display text-lg font-bold text-emerald-deep">{{ boxStore.chocolates.length }}</p>
            <p class="text-[10px] text-ink-muted">Cəmi</p>
          </div>
          <div class="rounded-2xl border border-gold/25 bg-white px-3.5 py-2 text-center">
            <p class="font-display text-lg font-bold text-emerald-primary">{{ activeCount }}</p>
            <p class="text-[10px] text-ink-muted">Aktiv</p>
          </div>
          <div class="rounded-2xl border border-gold/25 bg-white px-3.5 py-2 text-center">
            <p class="font-display text-lg font-bold text-gold-deep">{{ auto3dCount }}</p>
            <p class="text-[10px] text-ink-muted">Avto 3D</p>
          </div>
        </div>
      </section>

      <!-- Main Split: Upload Form + Live Previews -->
      <section class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Left: Form Card -->
        <form
          class="space-y-5 rounded-3xl border border-gold/25 bg-white p-5 shadow-[0_14px_34px_-22px_rgba(11,51,40,0.2)] sm:p-6 lg:col-span-7"
          @submit.prevent="submitForm"
        >
          <div class="flex items-center justify-between border-b border-gold/15 pb-3.5">
            <h2 class="font-display text-lg font-semibold text-emerald-deep">
              {{ isEditing ? 'Şokoladı Redaktə Et' : 'Yeni Şokolad Seçənəyi' }}
            </h2>
            <button
              v-if="isEditing"
              type="button"
              class="inline-flex items-center gap-1 rounded-full border border-gold/25 px-3 py-1 text-[11px] font-medium text-ink-muted transition hover:text-emerald-deep"
              @click="resetForm"
            >
              <X class="h-3.5 w-3.5" />
              <span>Ləğv et</span>
            </button>
          </div>

          <!-- Image Dropzone (PNG / JPG / WebP -> Automatic 3D Model) -->
          <div class="space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-xs font-semibold text-emerald-deep">
                Şokolad Şəkli (PNG / JPG / WebP) *
              </label>
              <label class="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-ink-muted">
                <input
                  v-model="trimPadding"
                  type="checkbox"
                  class="h-3.5 w-3.5 rounded border-gold/40 accent-emerald-primary"
                />
                <span>Boş kənarları avtomatik kəs</span>
              </label>
            </div>

            <div
              class="relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition"
              :class="
                isDragging
                  ? 'border-gold bg-gold-pale/45'
                  : form.imageUrl
                    ? 'border-emerald-primary/40 bg-emerald-mist/60'
                    : 'border-gold/35 bg-ivory hover:border-gold hover:bg-gold-pale/20'
              "
              @dragover.prevent="isDragging = true"
              @dragleave.prevent="isDragging = false"
              @drop.prevent="onDrop"
              @click="fileInputRef?.click()"
            >
              <input
                ref="fileInputRef"
                type="file"
                accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                class="hidden"
                @change="onFileInputChange"
              />

              <template v-if="isProcessingImage">
                <div class="py-4 text-xs font-medium text-emerald-deep">
                  Şəkil emal edilir və 3D model hazırlanır…
                </div>
              </template>

              <template v-else-if="form.imageUrl">
                <div class="flex w-full items-center gap-4 text-left">
                  <div
                    class="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-gold/35 p-2"
                    style="
                      background-image:
                        linear-gradient(45deg, #ebe7dc 25%, transparent 25%),
                        linear-gradient(-45deg, #ebe7dc 25%, transparent 25%),
                        linear-gradient(45deg, transparent 75%, #ebe7dc 75%),
                        linear-gradient(-45deg, transparent 75%, #ebe7dc 75%);
                      background-size: 14px 14px;
                      background-position: 0 0, 0 7px, 7px -7px, -7px 0;
                    "
                  >
                    <img
                      :src="form.imageUrl"
                      alt="Yüklənmiş şokolad şəkli"
                      class="h-full w-full drop-shadow-sm"
                      :class="form.hasTransparency ? 'object-contain' : 'rounded-lg object-cover'"
                    />
                  </div>
                  <div class="min-w-0 flex-1 space-y-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span
                        class="rounded-full bg-emerald-deep px-2 py-0.5 text-[10px] font-semibold text-gold-light uppercase"
                      >
                        {{ form.imageFormat }}
                      </span>
                      <span
                        class="rounded-full px-2 py-0.5 text-[10px] font-medium"
                        :class="
                          form.hasTransparency
                            ? 'bg-emerald-soft text-emerald-deep'
                            : 'bg-gold-pale text-gold-deep'
                        "
                      >
                        {{
                          lastProcessedMeta?.bgRemoved
                            ? 'Fon avtomatik silindi'
                            : form.hasTransparency
                              ? 'Şəffaf fon hazırdır'
                              : '3D-də fon təmizlənir'
                        }}
                      </span>
                    </div>
                    <p v-if="lastProcessedMeta" class="text-[11px] text-ink-muted">
                      {{ lastProcessedMeta.width }}×{{ lastProcessedMeta.height }} px ·
                      {{ formatBytes(lastProcessedMeta.sizeBytes) }}
                      <span v-if="lastProcessedMeta.trimmed"> · kənarlar kəsildi</span>
                    </p>
                    <p class="text-[11px] font-medium text-emerald-primary">
                      Başqa şəkil yükləmək üçün klikləyin
                    </p>
                  </div>
                </div>
              </template>

              <template v-else>
                <div
                  class="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-gold-pale text-gold-deep"
                >
                  <UploadCloud class="h-5 w-5" />
                </div>
                <p class="text-xs font-semibold text-emerald-deep">
                  Şokolad şəklini bura sürükləyin və ya seçin
                </p>
                <p class="mt-1 text-[11px] text-ink-muted">
                  PNG, JPG və ya WebP · Avtomatik 3D model kimi generasiya olunur · Maks. 10 MB
                </p>
              </template>
            </div>

            <p v-if="uploadError" class="text-xs font-medium text-danger">
              {{ uploadError }}
            </p>
          </div>

          <!-- Basic Details -->
          <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div class="sm:col-span-2">
              <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
                Şokoladın Adı *
              </label>
              <input
                v-model="form.name"
                type="text"
                placeholder="Məs: Püstəli Kvadrat Praline"
                class="w-full rounded-xl border border-gold/30 bg-ivory px-3.5 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
              />
            </div>

            <div>
              <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
                Kateqoriya
              </label>
              <select
                v-model="form.category"
                class="w-full rounded-xl border border-gold/30 bg-ivory px-3.5 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
              >
                <option v-for="(label, key) in categoryLabels" :key="key" :value="key">
                  {{ label }}
                </option>
              </select>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
                  Qiymət (AZN)
                </label>
                <input
                  v-model.number="form.price"
                  type="number"
                  step="0.1"
                  min="0"
                  class="w-full rounded-xl border border-gold/30 bg-ivory px-3 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
                />
              </div>
              <div>
                <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
                  Çəki (q)
                </label>
                <input
                  v-model.number="form.weightGrams"
                  type="number"
                  step="1"
                  min="1"
                  class="w-full rounded-xl border border-gold/30 bg-ivory px-3 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
                />
              </div>
            </div>

            <div class="sm:col-span-2">
              <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
                Dad Təsviri
              </label>
              <input
                v-model="form.flavorNotes"
                type="text"
                placeholder="Məs: Qovrulmuş Antep püstəsi və ağ şokolad qanaşı"
                class="w-full rounded-xl border border-gold/30 bg-ivory px-3.5 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
              />
            </div>

            <div class="sm:col-span-2">
              <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
                Tərkibi
              </label>
              <input
                v-model="form.ingredients"
                type="text"
                placeholder="Məs: Tünd şokolad, püstə pastası, kakao yağı"
                class="w-full rounded-xl border border-gold/30 bg-ivory px-3.5 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
              />
            </div>
          </div>

          <!-- 3D Model Generation Controls -->
          <div class="space-y-3.5 rounded-2xl border border-gold/20 bg-ivory/75 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 text-xs font-semibold text-emerald-deep">
                <Sparkles class="h-3.5 w-3.5 text-gold-deep" />
                <span>Avtomatik 3D Model Generasiya Ayarları</span>
              </div>
              <button
                v-if="rawUploadedFile"
                type="button"
                class="text-[10px] font-semibold text-emerald-primary hover:underline"
                @click="reprocessUploadedFile"
              >
                Şəkli yenidən emal et
              </button>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
                  3D Render Rejimi
                </label>
                <select
                  v-model="form.renderMode"
                  class="w-full rounded-xl border border-gold/25 bg-white px-2.5 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
                >
                  <option
                    v-for="modeKey in (['auto-3d', 'png-cutout', 'dome'] as const)"
                    :key="modeKey"
                    :value="modeKey"
                  >
                    {{ renderModeLabels[modeKey] }}
                  </option>
                </select>
              </div>

              <div>
                <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
                  Səth Parıltısı
                </label>
                <select
                  v-model="form.finish"
                  class="w-full rounded-xl border border-gold/25 bg-white px-2.5 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
                >
                  <option v-for="(label, key) in finishLabels" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>

              <div>
                <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
                  Kənar / Şokolad Rəngi
                </label>
                <div class="flex items-center gap-2 rounded-xl border border-gold/25 bg-white px-2.5 py-1.5">
                  <input
                    v-model="form.accentHex"
                    type="color"
                    class="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span class="font-mono text-[11px] text-ink-muted">{{ form.accentHex }}</span>
                </div>
              </div>
            </div>

            <!-- Auto-3D Specific Controls -->
            <div
              v-if="form.renderMode === 'auto-3d' || form.renderMode === 'auto'"
              class="grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              <div>
                <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
                  Arxa Plan Təmizləmə
                </label>
                <select
                  v-model="form.bgRemoval"
                  class="w-full rounded-xl border border-gold/25 bg-white px-2.5 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
                >
                  <option v-for="(label, key) in bgRemovalLabels" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>

              <div>
                <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
                  3D Forma Bazası
                </label>
                <select
                  v-model="form.baseShape"
                  class="w-full rounded-xl border border-gold/25 bg-white px-2.5 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
                >
                  <option v-for="(label, key) in baseShapeLabels" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div class="mb-1 flex items-center justify-between text-[11px]">
                  <span class="font-medium text-emerald-deep">Şəkil Miqyası</span>
                  <span class="font-semibold text-gold-deep">{{ form.imageScale.toFixed(2) }}×</span>
                </div>
                <input
                  v-model.number="form.imageScale"
                  type="range"
                  min="0.7"
                  max="1.45"
                  step="0.02"
                  class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-alabaster accent-emerald-primary"
                />
              </div>

              <div v-if="form.renderMode !== 'dome'">
                <div class="mb-1 flex items-center justify-between text-[11px]">
                  <span class="font-medium text-emerald-deep">3D Qalınlıq</span>
                  <span class="font-semibold text-gold-deep">{{ Math.round(form.thickness * 100) }}%</span>
                </div>
                <input
                  v-model.number="form.thickness"
                  type="range"
                  min="0.22"
                  max="0.82"
                  step="0.02"
                  class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-alabaster accent-emerald-primary"
                />
              </div>

              <div v-else>
                <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
                  Günbəz Forması
                </label>
                <select
                  v-model="form.shape"
                  class="w-full rounded-xl border border-gold/25 bg-white px-2.5 py-1.5 text-xs text-emerald-deep outline-none focus:border-gold"
                >
                  <option value="truffle">Yumru Truffle</option>
                  <option value="rocher">Hündür Roşer</option>
                  <option value="ganache">Hamar Qanaş</option>
                </select>
              </div>

              <template v-if="form.renderMode === 'auto-3d' || form.renderMode === 'auto'">
                <div>
                  <div class="mb-1 flex items-center justify-between text-[11px]">
                    <span class="font-medium text-emerald-deep">Relyef Dərinliyi</span>
                    <span class="font-semibold text-gold-deep">{{ Math.round(form.reliefStrength * 100) }}%</span>
                  </div>
                  <input
                    v-model.number="form.reliefStrength"
                    type="range"
                    min="0"
                    max="1"
                    step="0.02"
                    class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-alabaster accent-emerald-primary"
                  />
                </div>

                <div>
                  <div class="mb-1 flex items-center justify-between text-[11px]">
                    <span class="font-medium text-emerald-deep">Kənar Yuvarlaqlığı</span>
                    <span class="font-semibold text-gold-deep">{{ Math.round(form.bevel * 100) }}%</span>
                  </div>
                  <input
                    v-model.number="form.bevel"
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.02"
                    class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-alabaster accent-emerald-primary"
                  />
                </div>

                <div v-if="form.bgRemoval !== 'none' && !form.hasTransparency" class="sm:col-span-2">
                  <div class="mb-1 flex items-center justify-between text-[11px]">
                    <span class="font-medium text-emerald-deep">Fon Silmə Həssaslığı</span>
                    <span class="font-semibold text-gold-deep">{{ form.bgThreshold }}</span>
                  </div>
                  <input
                    v-model.number="form.bgThreshold"
                    type="range"
                    min="12"
                    max="95"
                    step="2"
                    class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-alabaster accent-emerald-primary"
                  />
                </div>
              </template>
            </div>
          </div>

          <!-- Active Toggle & Submit -->
          <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-emerald-deep">
              <input
                v-model="form.isActive"
                type="checkbox"
                class="h-4 w-4 rounded border-gold/40 accent-emerald-primary"
              />
              <span>Dizaynerdə müştərilərə görünsün</span>
            </label>

            <GoldButton
              variant="emerald"
              size="md"
              type="submit"
              :disabled="!canSave"
              class="disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Save v-if="isEditing" class="h-4 w-4 text-gold-light" />
              <Plus v-else class="h-4 w-4 text-gold-light" />
              <span>{{ isEditing ? 'Dəyişiklikləri Saxla' : 'Kataloqa Əlavə Et' }}</span>
            </GoldButton>
          </div>
        </form>

        <!-- Right: Live Interactive 3D Generator Preview + Catalog Row -->
        <aside class="space-y-4 lg:col-span-5">
          <div class="rounded-3xl border border-gold/25 bg-white p-5 sm:p-6">
            <div class="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 class="font-display text-base font-semibold text-emerald-deep">
                  Canlı 3D Model Önizləmə
                </h3>
                <p class="mt-0.5 text-[11px] text-ink-muted">
                  Şəklinizdən avtomatik yaradılan real 3D model
                </p>
              </div>
              <span
                class="rounded-full bg-gold-pale px-2.5 py-0.5 text-[9px] font-bold tracking-wider text-gold-deep uppercase"
              >
                Live WebGL
              </span>
            </div>

            <Chocolate3DPreview :chocolate="previewChocolateModel" />

            <!-- Simulated Catalog Row -->
            <div class="mt-4 rounded-2xl border border-gold/25 bg-ivory/70 p-3">
              <div class="flex items-center gap-3">
                <div
                  class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border border-gold/25 bg-white"
                  :class="previewIsPngCutout ? 'rounded-xl p-1' : 'rounded-xl'"
                >
                  <img
                    v-if="form.imageUrl"
                    :src="form.imageUrl"
                    alt="Kart önizləmə"
                    class="h-full w-full"
                    :class="previewIsPngCutout ? 'object-contain' : 'object-cover'"
                    :style="{ transform: `scale(${form.imageScale})` }"
                  />
                  <FileImage v-else class="h-5 w-5 text-gold/45" />
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <p class="truncate text-xs font-semibold text-emerald-deep">
                      {{ form.name.trim() || 'Şokoladın adı' }}
                    </p>
                    <span class="shrink-0 text-xs font-bold text-gold-deep">
                      {{ formatAzn(Number(form.price) || 0) }}
                    </span>
                  </div>
                  <p class="line-clamp-1 text-[11px] text-ink-muted">
                    {{ form.flavorNotes.trim() || 'Dad təsviri burada görünəcək' }}
                  </p>
                  <div class="mt-1 flex items-center gap-1.5">
                    <span class="rounded-full bg-emerald-soft px-2 py-0.5 text-[9px] font-medium text-emerald-deep">
                      {{ form.weightGrams }} q
                    </span>
                    <span class="rounded-full bg-gold-pale px-2 py-0.5 text-[9px] font-semibold text-gold-deep">
                      {{ categoryLabels[form.category] }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Info Card -->
          <div class="rounded-2xl border border-gold/20 bg-emerald-mist/65 p-4 text-[11px] leading-relaxed text-ink-muted">
            <p class="font-semibold text-emerald-deep">Avtomatik 3D Generasiya</p>
            <ul class="mt-1.5 list-disc space-y-1 pl-4">
              <li><strong>PNG, JPG və WebP</strong> dəstəklənir — tünd və ya açıq studio fonları avtomatik silinir.</li>
              <li>Şəkildəki naxışlar (Buta, bal pətəyi, qəhvə dənəsi, püstə və s.) real <strong>3D relyefə</strong> çevrilir.</li>
              <li>Varsayılan seçimlər avtomatik olaraq <code class="rounded bg-white px-1 py-0.5 text-[10px]">src/assets/</code> qovluqlarından götürülür.</li>
              <li>Yeni əlavə edilən şokoladlar IndexedDB-də saxlanılır və dərhal dizaynerdə görünür.</li>
            </ul>
          </div>
        </aside>
      </section>

      <!-- Existing Chocolate Catalog Table/Grid -->
      <section class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-xl font-semibold text-emerald-deep">
              Mövcud Şokolad Kataloqu ({{ boxStore.chocolates.length }})
            </h2>
            <p class="text-xs text-ink-muted">
              İstənilən şokoladı redaktə edə, gizlədə və ya silə bilərsiniz
            </p>
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-white px-3.5 py-2 text-xs font-medium text-ink-muted transition hover:border-gold hover:text-emerald-deep"
            @click="handleResetDemo"
          >
            <RotateCcw class="h-3.5 w-3.5 text-gold-deep" />
            <span>Assets Kataloqunu Bərpa Et</span>
          </button>
        </div>

        <div class="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <article
            v-for="ch in boxStore.chocolates"
            :key="ch.id"
            class="flex items-center gap-3.5 rounded-2xl border bg-white p-3.5 transition"
            :class="
              ch.isActive === false
                ? 'border-gold/15 opacity-60'
                : editingId === ch.id
                  ? 'border-gold ring-1 ring-gold shadow-gold'
                  : 'border-gold/20 hover:border-gold/50'
            "
          >
            <!-- Thumbnail -->
            <div
              class="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gold/25"
              :class="isPngCutoutChocolate(ch) ? 'bg-alabaster/70 p-1' : 'bg-black/90'"
            >
              <img
                :src="ch.imageUrl"
                :alt="ch.name"
                class="h-full w-full"
                :class="
                  isPngCutoutChocolate(ch)
                    ? 'object-contain drop-shadow-[0_3px_5px_rgba(11,51,40,0.2)]'
                    : 'object-cover'
                "
                :style="{
                  transform: `scale(${ch.imageScale ?? 1})`,
                  filter: ch.imageFilter ?? 'none',
                }"
              />
            </div>

            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <h3 class="truncate text-xs font-semibold text-emerald-deep">{{ ch.name }}</h3>
                <span
                  v-if="isAuto3dChocolate(ch)"
                  class="rounded bg-emerald-deep px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-gold-light uppercase"
                >
                  3D
                </span>
                <span
                  v-else-if="isPngCutoutChocolate(ch)"
                  class="rounded bg-emerald-primary px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-white uppercase"
                >
                  PNG
                </span>
                <span
                  v-if="ch.isDemo"
                  class="rounded bg-alabaster px-1.5 py-0.5 text-[8px] font-semibold text-ink-muted uppercase"
                >
                  Assets
                </span>
                <span
                  v-if="ch.isActive === false"
                  class="rounded bg-danger/10 px-1.5 py-0.5 text-[8px] font-semibold text-danger uppercase"
                >
                  Gizli
                </span>
              </div>
              <p class="line-clamp-1 text-[11px] text-ink-muted">{{ ch.flavorNotes }}</p>
              <div class="flex items-center gap-2 text-[11px]">
                <span class="font-bold text-gold-deep">{{ formatAzn(ch.price) }}</span>
                <span class="text-ink-muted">· {{ ch.weightGrams }} q</span>
                <span class="text-ink-muted">· {{ categoryLabels[ch.category] }}</span>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-full border border-gold/25 bg-ivory text-emerald-deep transition hover:border-gold hover:bg-gold-pale/50"
                :title="ch.isActive === false ? 'Aktiv et' : 'Gizlət'"
                @click="boxStore.toggleChocolateActive(ch.id)"
              >
                <Eye v-if="ch.isActive !== false" class="h-3.5 w-3.5" />
                <EyeOff v-else class="h-3.5 w-3.5 text-ink-muted" />
              </button>
              <button
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-full border border-gold/25 bg-ivory text-emerald-deep transition hover:border-gold hover:bg-gold-pale/50"
                title="Redaktə et"
                @click="startEdit(ch)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-full border border-gold/25 bg-ivory text-ink-muted transition hover:border-danger/45 hover:bg-danger/10 hover:text-danger"
                title="Sil"
                @click="handleDelete(ch)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>
          </article>
        </div>
      </section>
      </template>
    </main>
  </div>
</template>
