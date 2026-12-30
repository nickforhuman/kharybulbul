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
import BrandLogo from '@/components/common/BrandLogo.vue'
import GoldButton from '@/components/common/GoldButton.vue'
import {
  createChocolateSlug,
  formatBytes,
  isPngCutoutChocolate,
  processChocolatePngFile,
  type ProcessedPngResult,
} from '@/services/chocolateCatalog'
import { useBoxStore } from '@/stores/boxStore'
import type {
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
const isProcessingPng = ref(false)
const uploadError = ref('')
const statusToast = ref('')
const trimPadding = ref(true)
const editingId = ref<string | null>(null)
const lastProcessedMeta = ref<ProcessedPngResult | null>(null)

const categoryLabels: Record<ChocolateOption['category'], string> = {
  dark: 'Tünd (Bitter)',
  milk: 'Südlü',
  white: 'Ağ',
  nut: 'Fındıq / Qoz',
  fruit: 'Meyvəli',
}

const finishLabels: Record<ChocolateFinish, string> = {
  glossy: 'Parlaq (Qanaş)',
  nutty: 'Teksturalı (Roşer)',
  matte: 'Mat (Truffle)',
}

const renderModeLabels: Record<ChocolateRenderMode, string> = {
  auto: 'Avtomatik (PNG kəsim)',
  'png-cutout': 'PNG Kəsim (3D qatlı)',
  dome: '3D Günbəz (Dairəvi)',
}

const form = reactive({
  name: '',
  flavorNotes: '',
  category: 'dark' as ChocolateOption['category'],
  weightGrams: 16,
  price: 4.0,
  ingredients: '',
  accentHex: '#6b4d3d',
  imageUrl: '',
  imageFormat: 'png' as 'png' | 'jpg' | 'webp',
  hasTransparency: true,
  renderMode: 'png-cutout' as ChocolateRenderMode,
  shape: 'truffle' as ChocolateShape,
  finish: 'glossy' as ChocolateFinish,
  thickness: 0.42,
  imageScale: 1.0,
  isActive: true,
})

const activeCount = computed(() => boxStore.activeChocolates.length)
const pngCount = computed(() => boxStore.chocolates.filter(isPngCutoutChocolate).length)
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
  uploadError.value = ''
  form.name = ''
  form.flavorNotes = ''
  form.category = 'dark'
  form.weightGrams = 16
  form.price = 4.0
  form.ingredients = ''
  form.accentHex = '#6b4d3d'
  form.imageUrl = ''
  form.imageFormat = 'png'
  form.hasTransparency = true
  form.renderMode = 'png-cutout'
  form.shape = 'truffle'
  form.finish = 'glossy'
  form.thickness = 0.42
  form.imageScale = 1.0
  form.isActive = true
}

function startEdit(ch: ChocolateOption) {
  editingId.value = ch.id
  lastProcessedMeta.value = null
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
  form.renderMode = ch.renderMode ?? (isPngCutoutChocolate(ch) ? 'png-cutout' : 'dome')
  form.shape = ch.shape ?? 'truffle'
  form.finish = ch.finish ?? 'glossy'
  form.thickness = ch.thickness ?? 0.42
  form.imageScale = ch.imageScale ?? (isPngCutoutChocolate(ch) ? 1.0 : 1.38)
  form.isActive = ch.isActive !== false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function handlePngFile(file: File | undefined) {
  if (!file) return
  uploadError.value = ''
  isProcessingPng.value = true
  try {
    const result = await processChocolatePngFile(file, {
      trimTransparentPadding: trimPadding.value,
    })
    lastProcessedMeta.value = result
    form.imageUrl = result.dataUrl
    form.imageFormat = 'png'
    form.hasTransparency = result.hasTransparency
    form.renderMode = result.hasTransparency ? 'png-cutout' : 'auto'
    form.imageScale = 1.0

    // Helpful auto-name suggestion from filename when adding a new chocolate
    if (!form.name.trim()) {
      const cleaned = file.name
        .replace(/\.png$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim()
      if (cleaned) {
        form.name = cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
      }
    }
  } catch (err) {
    uploadError.value =
      err instanceof Error ? err.message : 'PNG şəkli emal edilərkən xəta baş verdi.'
  } finally {
    isProcessingPng.value = false
  }
}

function onFileInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  void handlePngFile(input.files?.[0])
  input.value = ''
}

function onDrop(event: DragEvent) {
  isDragging.value = false
  void handlePngFile(event.dataTransfer?.files?.[0])
}

async function submitForm() {
  if (!canSave.value) return
  const payload: Omit<ChocolateOption, 'id'> = {
    name: form.name.trim(),
    flavorNotes: form.flavorNotes.trim() || 'Əl işi şokolad seçimi',
    category: form.category,
    weightGrams: Number(form.weightGrams) || 16,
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
    imageScale: Number(form.imageScale),
    isActive: form.isActive,
    isDemo: false,
  }

  if (editingId.value) {
    await boxStore.updateChocolate(editingId.value, payload)
    showToast(`"${payload.name}" yeniləndi`)
  } else {
    const id = createChocolateSlug(payload.name)
    await boxStore.addChocolate({
      id,
      ...payload,
      createdAt: new Date().toISOString(),
    })
    showToast(`"${payload.name}" PNG kataloquna əlavə edildi`)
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
            PNG Formatında Şokolad Əlavə Et
          </h1>
          <p class="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-muted sm:text-sm">
            Şəffaf arxa planlı <strong>.png</strong> şokolad şəkillərini yükləyin. Əlavə edilən
            seçimlər avtomatik yadda saxlanılır və 3D qutu dizaynerində real qalınlıq, parıltı və
            kölgə ilə dərhal görünür.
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
            <p class="font-display text-lg font-bold text-gold-deep">{{ pngCount }}</p>
            <p class="text-[10px] text-ink-muted">PNG</p>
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

          <!-- PNG Dropzone -->
          <div class="space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-xs font-semibold text-emerald-deep">
                Şokolad Şəkli (Yalnız PNG) *
              </label>
              <label class="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-ink-muted">
                <input
                  v-model="trimPadding"
                  type="checkbox"
                  class="h-3.5 w-3.5 rounded border-gold/40 accent-emerald-primary"
                />
                <span>Şəffaf kənarları avtomatik kəs</span>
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
                accept="image/png,.png"
                class="hidden"
                @change="onFileInputChange"
              />

              <template v-if="isProcessingPng">
                <div class="py-4 text-xs font-medium text-emerald-deep">
                  PNG yoxlanılır və optimallaşdırılır…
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
                      alt="Yüklənmiş PNG"
                      class="h-full w-full object-contain drop-shadow-sm"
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
                        {{ form.hasTransparency ? 'Şəffaf fon aşkarlandı' : 'Fonlu şəkil' }}
                      </span>
                    </div>
                    <p v-if="lastProcessedMeta" class="text-[11px] text-ink-muted">
                      {{ lastProcessedMeta.width }}×{{ lastProcessedMeta.height }} px ·
                      {{ formatBytes(lastProcessedMeta.sizeBytes) }}
                      <span v-if="lastProcessedMeta.trimmed"> · kənarlar kəsildi</span>
                    </p>
                    <p class="text-[11px] font-medium text-emerald-primary">
                      Başqa PNG yükləmək üçün klikləyin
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
                  Şokolad PNG faylını bura sürükləyin və ya seçin
                </p>
                <p class="mt-1 text-[11px] text-ink-muted">
                  Yalnız .png (şəffaf arxa plan tövsiyə olunur) · Maks. 8 MB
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

          <!-- 3D Appearance Controls -->
          <div class="space-y-3.5 rounded-2xl border border-gold/20 bg-ivory/75 p-4">
            <div class="flex items-center gap-2 text-xs font-semibold text-emerald-deep">
              <Sparkles class="h-3.5 w-3.5 text-gold-deep" />
              <span>3D Qutuda Görünüş Ayarları</span>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
                  Render Rejimi
                </label>
                <select
                  v-model="form.renderMode"
                  class="w-full rounded-xl border border-gold/25 bg-white px-2.5 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
                >
                  <option v-for="(label, key) in renderModeLabels" :key="key" :value="key">
                    {{ label }}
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
                  Şokolad Rəngi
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
                  max="1.65"
                  step="0.02"
                  class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-alabaster accent-emerald-primary"
                />
              </div>

              <div v-if="previewIsPngCutout">
                <div class="mb-1 flex items-center justify-between text-[11px]">
                  <span class="font-medium text-emerald-deep">3D Qalınlıq</span>
                  <span class="font-semibold text-gold-deep">{{ Math.round(form.thickness * 100) }}%</span>
                </div>
                <input
                  v-model.number="form.thickness"
                  type="range"
                  min="0.2"
                  max="0.8"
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

        <!-- Right: Live Multi-Surface Preview -->
        <aside class="space-y-4 lg:col-span-5">
          <div class="rounded-3xl border border-gold/25 bg-white p-5 sm:p-6">
            <h3 class="font-display text-base font-semibold text-emerald-deep">
              Canlı Önizləmə
            </h3>
            <p class="mt-0.5 text-[11px] text-ink-muted">
              PNG şəklinizin kataloqda və qutu xanalarında necə görünəcəyi
            </p>

            <!-- 3 Background Swatches -->
            <div class="mt-4 grid grid-cols-3 gap-2.5">
              <!-- Light card -->
              <div class="flex flex-col items-center gap-1.5">
                <div
                  class="flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border border-gold/25 bg-ivory p-3"
                >
                  <template v-if="form.imageUrl">
                    <img
                      :src="form.imageUrl"
                      alt="Açıq fon önizləmə"
                      class="h-full w-full drop-shadow-[0_5px_8px_rgba(11,51,40,0.2)]"
                      :class="previewIsPngCutout ? 'object-contain' : 'rounded-full object-cover'"
                      :style="{ transform: `scale(${form.imageScale})` }"
                    />
                  </template>
                  <FileImage v-else class="h-7 w-7 text-gold/50" />
                </div>
                <span class="text-[10px] font-medium text-ink-muted">Kataloq</span>
              </div>

              <!-- Gold cavity -->
              <div class="flex flex-col items-center gap-1.5">
                <div
                  class="flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border border-gold/50 p-3 shadow-inner"
                  style="
                    background: radial-gradient(
                      circle at 50% 42%,
                      rgba(255, 232, 162, 0.72) 0%,
                      rgba(128, 88, 22, 0.9) 100%
                    );
                  "
                >
                  <template v-if="form.imageUrl">
                    <img
                      :src="form.imageUrl"
                      alt="Qızılı xana önizləmə"
                      class="h-full w-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.48)]"
                      :class="previewIsPngCutout ? 'object-contain' : 'rounded-full object-cover'"
                      :style="{ transform: `scale(${form.imageScale})` }"
                    />
                  </template>
                  <FileImage v-else class="h-7 w-7 text-white/55" />
                </div>
                <span class="text-[10px] font-medium text-ink-muted">Qızılı Xana</span>
              </div>

              <!-- Dark velvet -->
              <div class="flex flex-col items-center gap-1.5">
                <div
                  class="flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border border-gold/30 bg-[#181512] p-3"
                >
                  <template v-if="form.imageUrl">
                    <img
                      :src="form.imageUrl"
                      alt="Məxmər fon önizləmə"
                      class="h-full w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
                      :class="previewIsPngCutout ? 'object-contain' : 'rounded-full object-cover'"
                      :style="{ transform: `scale(${form.imageScale})` }"
                    />
                  </template>
                  <FileImage v-else class="h-7 w-7 text-gold-light/40" />
                </div>
                <span class="text-[10px] font-medium text-ink-muted">Tünd Fon</span>
              </div>
            </div>

            <!-- Simulated Catalog Row -->
            <div class="mt-5 rounded-2xl border border-gold/25 bg-ivory/70 p-3">
              <div class="flex items-center gap-3">
                <div
                  class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border border-gold/25 bg-white"
                  :class="previewIsPngCutout ? 'rounded-xl p-1' : 'rounded-full'"
                >
                  <img
                    v-if="form.imageUrl"
                    :src="form.imageUrl"
                    alt="Kart önizləmə"
                    class="h-full w-full"
                    :class="previewIsPngCutout ? 'object-contain' : 'rounded-full object-cover'"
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

          <!-- API/Persistence Info Card -->
          <div class="rounded-2xl border border-gold/20 bg-emerald-mist/65 p-4 text-[11px] leading-relaxed text-ink-muted">
            <p class="font-semibold text-emerald-deep">PNG Tövsiyələri</p>
            <ul class="mt-1.5 list-disc space-y-1 pl-4">
              <li>Ən yaxşı 3D görünüş üçün <strong>yuxarıdan çəkilmiş (top-down)</strong> və <strong>şəffaf fonlu PNG</strong> istifadə edin.</li>
              <li>Kvadrat, ürək, oval və ya yumru istənilən forma avtomatik öz konturu ilə 3D qutuda kəsilir.</li>
              <li>Hal-hazırda məlumatlar brauzer yaddaşında (IndexedDB) saxlanılır; real backend API qoşmaq üçün <code class="rounded bg-white px-1 py-0.5 text-[10px]">src/services/chocolateCatalog.ts</code> faylını əvəzləmək kifayətdir.</li>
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
            <span>Demo Kataloqu Bərpa Et</span>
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
              class="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-gold/25"
              :class="isPngCutoutChocolate(ch) ? 'rounded-xl bg-alabaster/70 p-1' : 'rounded-full bg-alabaster'"
            >
              <img
                :src="ch.imageUrl"
                :alt="ch.name"
                class="h-full w-full"
                :class="
                  isPngCutoutChocolate(ch)
                    ? 'object-contain drop-shadow-[0_3px_5px_rgba(11,51,40,0.2)]'
                    : 'rounded-full object-cover'
                "
                :style="{
                  transform: `scale(${ch.imageScale ?? (isPngCutoutChocolate(ch) ? 1 : 1.38)})`,
                  filter: ch.imageFilter ?? 'none',
                }"
              />
            </div>

            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <h3 class="truncate text-xs font-semibold text-emerald-deep">{{ ch.name }}</h3>
                <span
                  v-if="isPngCutoutChocolate(ch)"
                  class="rounded bg-emerald-deep px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-gold-light uppercase"
                >
                  PNG
                </span>
                <span
                  v-if="ch.isDemo"
                  class="rounded bg-alabaster px-1.5 py-0.5 text-[8px] font-semibold text-ink-muted uppercase"
                >
                  Demo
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
