<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import {
  Check,
  Cookie,
  Eye,
  EyeOff,
  FileImage,
  Gift,
  Music,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from '@lucide/vue'
import GoldButton from '@/components/common/GoldButton.vue'
import { LID_TEXT_COLORS } from '@/config/box.config'
import { formatBytes, isPngCutoutChocolate } from '@/services/chocolateCatalog'
import {
  createReadySetSlug,
  processReadySetImageFile,
  type ProcessedSetImageResult,
} from '@/services/readySetsCatalog'
import { useBoxStore } from '@/stores/boxStore'
import type {
  LidFontFamily,
  LidTextColorId,
  LidTextPosition,
  ReadyBoxSet,
} from '@/types/box'
import { formatAzn } from '@/utils/formatOrder'

const emit = defineEmits<{
  toast: [message: string]
}>()

const boxStore = useBoxStore()

const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const isProcessingImage = ref(false)
const uploadError = ref('')
const editingId = ref<string | null>(null)
const lastImageMeta = ref<ProcessedSetImageResult | null>(null)

const badgeSuggestions = ['Ən Çox Satılan', 'Yeni', 'Hədiyyəlik', 'Limitli', 'Endirimli']

const defaultModel = boxStore.boxModels[0]!

const form = reactive({
  name: '',
  description: '',
  badge: '',
  imageUrl: defaultModel.previewImageUrl,
  boxModelId: defaultModel.id,
  outerColorId: defaultModel.defaultOuterColorId,
  innerColorId: defaultModel.defaultInnerColorId,
  coverId: defaultModel.defaultCoverId ?? boxStore.lidCovers[0]?.id ?? 'cover-kharybulbul',
  musicId: (boxStore.musicTracks[0]?.id ?? null) as string | null,
  chocolateIds: [] as Array<string | null>,
  lidTextEnabled: false,
  lidTitle: 'Sevgi ilə',
  lidSubtitle: 'Xarıbülbül',
  lidDedication: '',
  lidFontFamily: 'display' as LidFontFamily,
  lidColorId: 'gold' as LidTextColorId,
  lidPosition: 'center' as LidTextPosition,
  price: 0,
  compareAtPrice: '' as string | number,
  isActive: true,
})

const selectedModel = computed(
  () =>
    boxStore.boxModels.find((m) => m.id === form.boxModelId) ?? boxStore.boxModels[0]!,
)

const selectedOuterColor = computed(
  () =>
    boxStore.outerColors.find((c) => c.id === form.outerColorId) ??
    boxStore.outerColors[0]!,
)

const selectedInnerColor = computed(
  () =>
    boxStore.innerColors.find((c) => c.id === form.innerColorId) ??
    boxStore.innerColors[0]!,
)

const selectedCover = computed(
  () => boxStore.lidCovers.find((c) => c.id === form.coverId) ?? null,
)

const selectedMusic = computed(() => {
  if (!selectedModel.value.supportsMusic || !form.musicId) return null
  return boxStore.musicTracks.find((m) => m.id === form.musicId) ?? null
})

const maxSlots = computed(
  () => selectedModel.value.trayCols * selectedModel.value.trayRows,
)

const filledChocolatesCount = computed(
  () => form.chocolateIds.filter((id) => Boolean(id)).length,
)

const chocolateSummary = computed(() => {
  const counts = new Map<string, number>()
  for (const id of form.chocolateIds) {
    if (!id) continue
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return Array.from(counts.entries())
    .map(([id, qty]) => {
      const ch = boxStore.chocolates.find((c) => c.id === id)
      return ch ? { chocolate: ch, qty } : null
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
})

const calculatedTotal = computed(() => {
  const base = selectedModel.value.baseBoxPrice
  const colorDelta = selectedOuterColor.value.priceDelta
  const coverDelta = selectedModel.value.supportsCoverImage
    ? (selectedCover.value?.priceDelta ?? 0)
    : 0
  const chocTotal = chocolateSummary.value.reduce(
    (sum, item) => sum + item.chocolate.price * item.qty,
    0,
  )
  const musicTotal =
    selectedModel.value.supportsMusic && selectedMusic.value
      ? selectedModel.value.musicModulePrice
      : 0
  return Number((base + colorDelta + coverDelta + chocTotal + musicTotal).toFixed(2))
})

const isEditing = computed(() => editingId.value !== null)
const activeCount = computed(() => boxStore.activeReadyBoxSets.length)
const discountedCount = computed(
  () =>
    boxStore.readyBoxSets.filter(
      (s) => s.compareAtPrice && s.compareAtPrice > s.price,
    ).length,
)

const canSave = computed(
  () =>
    form.name.trim().length >= 2 &&
    Boolean(form.imageUrl) &&
    Number(form.price) >= 0,
)

function buildAssortedForCount(count: number): Array<string | null> {
  const ids = boxStore.activeChocolates.map((c) => c.id)
  if (ids.length === 0) return Array.from({ length: count }, () => null)
  return Array.from({ length: count }, (_, idx) => ids[idx % ids.length] ?? null)
}

// Initialize form with assorted chocolates for the default box model
form.chocolateIds = buildAssortedForCount(maxSlots.value)
form.price = calculatedTotal.value

function onBoxModelChange() {
  const model = selectedModel.value
  const prevImage = boxStore.boxModels.find((m) => m.previewImageUrl === form.imageUrl)
  if (prevImage || !form.imageUrl) {
    form.imageUrl = model.previewImageUrl
    lastImageMeta.value = null
  }
  form.outerColorId = model.defaultOuterColorId
  form.innerColorId = model.defaultInnerColorId
  if (model.supportsCoverImage && model.defaultCoverId) {
    form.coverId = model.defaultCoverId
  }
  if (model.supportsMusic && !form.musicId) {
    form.musicId = boxStore.musicTracks[0]?.id ?? null
  }
  const nextCount = model.trayCols * model.trayRows
  const prev = form.chocolateIds
  const pool = boxStore.activeChocolates.map((c) => c.id)
  form.chocolateIds = Array.from({ length: nextCount }, (_, idx) => {
    if (idx < prev.length) return prev[idx] ?? null
    return pool.length > 0 ? (pool[idx % pool.length] ?? null) : null
  })
}

function addChocolateToSet(chocolateId: string) {
  const emptyIdx = form.chocolateIds.findIndex((id) => !id)
  if (emptyIdx !== -1) {
    const next = [...form.chocolateIds]
    next[emptyIdx] = chocolateId
    form.chocolateIds = next
  } else if (form.chocolateIds.length < maxSlots.value) {
    form.chocolateIds = [...form.chocolateIds, chocolateId]
  }
}

function removeOneChocolateFromSet(chocolateId: string) {
  const idx = form.chocolateIds.lastIndexOf(chocolateId)
  if (idx !== -1) {
    const next = [...form.chocolateIds]
    next[idx] = null
    form.chocolateIds = next
  }
}

function fillAssorted() {
  form.chocolateIds = buildAssortedForCount(maxSlots.value)
}

function clearChocolates() {
  form.chocolateIds = Array.from({ length: maxSlots.value }, () => null)
}

function useCalculatedPrice() {
  form.price = calculatedTotal.value
}

function useModelPreviewImage() {
  form.imageUrl = selectedModel.value.previewImageUrl
  lastImageMeta.value = null
  uploadError.value = ''
}

function resetForm() {
  editingId.value = null
  lastImageMeta.value = null
  uploadError.value = ''
  const model = boxStore.boxModels[0]!
  form.name = ''
  form.description = ''
  form.badge = ''
  form.imageUrl = model.previewImageUrl
  form.boxModelId = model.id
  form.outerColorId = model.defaultOuterColorId
  form.innerColorId = model.defaultInnerColorId
  form.coverId = model.defaultCoverId ?? boxStore.lidCovers[0]?.id ?? 'cover-kharybulbul'
  form.musicId = boxStore.musicTracks[0]?.id ?? null
  form.chocolateIds = buildAssortedForCount(model.trayCols * model.trayRows)
  form.lidTextEnabled = false
  form.lidTitle = 'Sevgi ilə'
  form.lidSubtitle = 'Xarıbülbül'
  form.lidDedication = ''
  form.lidFontFamily = 'display'
  form.lidColorId = 'gold'
  form.lidPosition = 'center'
  form.price = calculatedTotal.value
  form.compareAtPrice = ''
  form.isActive = true
}

function startEdit(set: ReadyBoxSet) {
  editingId.value = set.id
  lastImageMeta.value = null
  uploadError.value = ''
  const model = boxStore.boxModels.find((m) => m.id === set.boxModelId) ?? boxStore.boxModels[0]!
  form.name = set.name
  form.description = set.description
  form.badge = set.badge ?? ''
  form.imageUrl = set.imageUrl
  form.boxModelId = model.id
  form.outerColorId = set.outerColorId
  form.innerColorId = set.innerColorId
  form.coverId = set.coverId ?? model.defaultCoverId ?? boxStore.lidCovers[0]?.id ?? 'cover-kharybulbul'
  form.musicId = set.musicId === undefined ? (model.supportsMusic ? (boxStore.musicTracks[0]?.id ?? null) : null) : set.musicId
  const count = model.trayCols * model.trayRows
  form.chocolateIds = Array.from({ length: count }, (_, idx) => set.chocolateIds[idx] ?? null)
  form.lidTextEnabled = Boolean(set.lidText?.enabled)
  form.lidTitle = set.lidText?.title ?? 'Sevgi ilə'
  form.lidSubtitle = set.lidText?.subtitle ?? 'Xarıbülbül'
  form.lidDedication = set.lidText?.dedication ?? ''
  form.lidFontFamily = set.lidText?.fontFamily ?? 'display'
  form.lidColorId = set.lidText?.colorId ?? 'gold'
  form.lidPosition = set.lidText?.position ?? 'center'
  form.price = set.price
  form.compareAtPrice = set.compareAtPrice ?? ''
  form.isActive = set.isActive !== false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function handleImageFile(file: File | undefined) {
  if (!file) return
  uploadError.value = ''
  isProcessingImage.value = true
  try {
    const result = await processReadySetImageFile(file)
    lastImageMeta.value = result
    form.imageUrl = result.dataUrl
  } catch (err) {
    uploadError.value =
      err instanceof Error ? err.message : 'Şəkil emal edilərkən xəta baş verdi.'
  } finally {
    isProcessingImage.value = false
  }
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
  const parsedCompare =
    form.compareAtPrice === '' || form.compareAtPrice === null
      ? null
      : Number(Number(form.compareAtPrice).toFixed(2))

  const payload: Omit<ReadyBoxSet, 'id'> = {
    name: form.name.trim(),
    description:
      form.description.trim() ||
      `${selectedModel.value.shortName} və seçilmiş şokoladlardan ibarət hazır hədiyyə seti.`,
    badge: form.badge.trim() || undefined,
    imageUrl: form.imageUrl,
    boxModelId: selectedModel.value.id,
    outerColorId: form.outerColorId,
    innerColorId: form.innerColorId,
    coverId: selectedModel.value.supportsCoverImage ? form.coverId : undefined,
    musicId: selectedModel.value.supportsMusic ? form.musicId : null,
    lidText: form.lidTextEnabled
      ? {
          enabled: true,
          title: form.lidTitle.trim(),
          subtitle: form.lidSubtitle.trim(),
          dedication: form.lidDedication.trim(),
          fontFamily: form.lidFontFamily,
          colorId: form.lidColorId,
          position: form.lidPosition,
        }
      : { enabled: false },
    chocolateIds: [...form.chocolateIds],
    price: Number(Number(form.price).toFixed(2)),
    compareAtPrice: parsedCompare && parsedCompare > 0 ? parsedCompare : null,
    isActive: form.isActive,
    isDemo: false,
  }

  if (editingId.value) {
    await boxStore.updateReadyBoxSet(editingId.value, payload)
    emit('toast', `"${payload.name}" seti yeniləndi`)
  } else {
    await boxStore.addReadyBoxSet({
      id: createReadySetSlug(payload.name),
      ...payload,
      createdAt: new Date().toISOString(),
    })
    emit('toast', `"${payload.name}" hazır setlərə əlavə edildi`)
  }

  resetForm()
}

async function handleDelete(set: ReadyBoxSet) {
  await boxStore.deleteReadyBoxSet(set.id)
  if (editingId.value === set.id) resetForm()
  emit('toast', `"${set.name}" silindi`)
}

async function handleResetDemo() {
  await boxStore.resetReadyBoxSetsToDemo()
  resetForm()
  emit('toast', 'Demo hazır qutu setləri bərpa edildi')
}

function getBoxModelName(id: string): string {
  return boxStore.boxModels.find((m) => m.id === id)?.shortName ?? id
}

function getSetChocolateCount(set: ReadyBoxSet): number {
  return set.chocolateIds.filter((id) => Boolean(id)).length
}

function setSupportsMusic(set: ReadyBoxSet): boolean {
  const model = boxStore.boxModels.find((m) => m.id === set.boxModelId)
  return Boolean(model?.supportsMusic && set.musicId)
}

const previewComparePrice = computed(() => {
  const n = Number(form.compareAtPrice)
  return Number.isFinite(n) && n > Number(form.price) ? n : null
})
</script>

<template>
  <div class="space-y-8">
    <!-- Page Title & Stats -->
    <section class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p class="text-[10px] font-semibold tracking-[0.22em] text-gold-deep uppercase">
          Hazır Qutu Setləri İdarəetməsi
        </p>
        <h1 class="mt-1 font-display text-2xl font-semibold text-emerald-deep sm:text-3xl">
          Müştərilər üçün Hazır Qutu Seti Əlavə Et
        </h1>
        <p class="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-muted sm:text-sm">
          Hazır yığılmış qutu setlərini buradan yaradın və ya redaktə edin. Aktiv setlər dərhal
          müştəri tərəfində (ana səhifə və dizayner) görünür — seçildikdə bütün qutu, şokolad və
          musiqi ayarları avtomatik yüklənir.
        </p>
      </div>

      <div class="flex shrink-0 items-center gap-2.5">
        <div class="rounded-2xl border border-gold/25 bg-white px-3.5 py-2 text-center">
          <p class="font-display text-lg font-bold text-emerald-deep">
            {{ boxStore.readyBoxSets.length }}
          </p>
          <p class="text-[10px] text-ink-muted">Cəmi</p>
        </div>
        <div class="rounded-2xl border border-gold/25 bg-white px-3.5 py-2 text-center">
          <p class="font-display text-lg font-bold text-emerald-primary">{{ activeCount }}</p>
          <p class="text-[10px] text-ink-muted">Aktiv</p>
        </div>
        <div class="rounded-2xl border border-gold/25 bg-white px-3.5 py-2 text-center">
          <p class="font-display text-lg font-bold text-gold-deep">{{ discountedCount }}</p>
          <p class="text-[10px] text-ink-muted">Endirimli</p>
        </div>
      </div>
    </section>

    <!-- Main Split: Set Builder Form + Live Client Card Preview -->
    <section class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <!-- Left: Form Card -->
      <form
        class="space-y-5 rounded-3xl border border-gold/25 bg-white p-5 shadow-[0_14px_34px_-22px_rgba(11,51,40,0.2)] sm:p-6 lg:col-span-7"
        @submit.prevent="submitForm"
      >
        <div class="flex items-center justify-between border-b border-gold/15 pb-3.5">
          <h2 class="font-display text-lg font-semibold text-emerald-deep">
            {{ isEditing ? 'Hazır Seti Redaktə Et' : 'Yeni Hazır Qutu Seti' }}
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

        <!-- Set Image Dropzone -->
        <div class="space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label class="text-xs font-semibold text-emerald-deep">
              Set Şəkli (PNG / JPG / WebP) *
            </label>
            <button
              type="button"
              class="text-[11px] font-medium text-gold-deep hover:underline"
              @click="useModelPreviewImage"
            >
              Seçilmiş qutu modelinin şəklini istifadə et
            </button>
          </div>

          <div
            class="relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center transition"
            :class="
              isDragging
                ? 'border-gold bg-gold-pale/45'
                : form.imageUrl
                  ? 'border-emerald-primary/35 bg-emerald-mist/50'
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
                Şəkil optimallaşdırılır…
              </div>
            </template>

            <template v-else-if="form.imageUrl">
              <div class="flex w-full items-center gap-4 text-left">
                <div
                  class="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-gold/30 bg-alabaster"
                >
                  <img
                    :src="form.imageUrl"
                    alt="Set önizləmə şəkli"
                    class="h-full w-full object-cover"
                  />
                </div>
                <div class="min-w-0 flex-1 space-y-1">
                  <p class="text-xs font-semibold text-emerald-deep">
                    Set şəkli hazırdır
                  </p>
                  <p v-if="lastImageMeta" class="text-[11px] text-ink-muted">
                    {{ lastImageMeta.width }}×{{ lastImageMeta.height }} px ·
                    {{ formatBytes(lastImageMeta.sizeBytes) }}
                  </p>
                  <p class="text-[11px] font-medium text-emerald-primary">
                    Öz şəklinizi yükləmək üçün klikləyin və ya faylı bura sürükləyin
                  </p>
                </div>
              </div>
            </template>

            <template v-else>
              <div
                class="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-gold-pale text-gold-deep"
              >
                <UploadCloud class="h-5 w-5" />
              </div>
              <p class="text-xs font-semibold text-emerald-deep">
                Set şəklini bura sürükləyin və ya seçin
              </p>
              <p class="mt-0.5 text-[11px] text-ink-muted">PNG, JPG və ya WebP · Maks. 8 MB</p>
            </template>
          </div>

          <p v-if="uploadError" class="text-xs font-medium text-danger">
            {{ uploadError }}
          </p>
        </div>

        <!-- Basic Fields -->
        <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div class="sm:col-span-2">
            <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
              Setin Adı *
            </label>
            <input
              v-model="form.name"
              type="text"
              placeholder="Məs: Xarıbülbül Romantik Set"
              class="w-full rounded-xl border border-gold/30 bg-ivory px-3.5 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
            />
          </div>

          <div class="sm:col-span-2">
            <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
              Qısa Təsvir
            </label>
            <textarea
              v-model="form.description"
              rows="2"
              placeholder="Müştəri kartında görünəcək qısa və cəlbedici təsvir…"
              class="w-full resize-none rounded-xl border border-gold/30 bg-ivory px-3.5 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
            />
          </div>

          <div class="sm:col-span-2">
            <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
              Etiket / Badge (istəyə bağlı)
            </label>
            <input
              v-model="form.badge"
              type="text"
              placeholder="Məs: Ən Çox Satılan"
              class="w-full rounded-xl border border-gold/30 bg-ivory px-3.5 py-2 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
            />
            <div class="mt-1.5 flex flex-wrap gap-1.5">
              <button
                v-for="tag in badgeSuggestions"
                :key="tag"
                type="button"
                class="rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition"
                :class="
                  form.badge === tag
                    ? 'border-gold bg-gold-pale text-gold-deep'
                    : 'border-gold/25 bg-white text-ink-muted hover:border-gold/60'
                "
                @click="form.badge = form.badge === tag ? '' : tag"
              >
                {{ tag }}
              </button>
            </div>
          </div>

          <!-- Pricing -->
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
              Set Qiyməti (AZN) *
            </label>
            <input
              v-model.number="form.price"
              type="number"
              step="0.5"
              min="0"
              class="w-full rounded-xl border border-gold/30 bg-ivory px-3.5 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
            />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-semibold text-emerald-deep">
              Köhnə Qiymət (endirim göstərmək üçün)
            </label>
            <input
              v-model="form.compareAtPrice"
              type="number"
              step="0.5"
              min="0"
              placeholder="İstəyə bağlı"
              class="w-full rounded-xl border border-gold/30 bg-ivory px-3.5 py-2.5 text-xs text-emerald-deep outline-none transition focus:border-gold focus:bg-white"
            />
          </div>

          <div class="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/20 bg-emerald-mist/60 px-3.5 py-2 text-[11px]">
            <span class="text-ink-muted">
              Komponentlərin cəmi dəyəri:
              <strong class="text-emerald-deep">{{ formatAzn(calculatedTotal) }}</strong>
            </span>
            <button
              type="button"
              class="font-semibold text-gold-deep hover:underline"
              @click="useCalculatedPrice"
            >
              Bu qiyməti tətbiq et
            </button>
          </div>
        </div>

        <!-- Box Configuration -->
        <div class="space-y-4 rounded-2xl border border-gold/20 bg-ivory/75 p-4">
          <div class="flex items-center gap-2 text-xs font-semibold text-emerald-deep">
            <Package class="h-3.5 w-3.5 text-gold-deep" />
            <span>Qutu Konfiqurasiyası</span>
          </div>

          <div>
            <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
              Qutu Modeli
            </label>
            <select
              v-model="form.boxModelId"
              class="w-full rounded-xl border border-gold/25 bg-white px-3 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
              @change="onBoxModelChange"
            >
              <option
                v-for="model in boxStore.boxModels"
                :key="model.id"
                :value="model.id"
              >
                {{ model.name }} ({{ model.trayCols * model.trayRows }} şokolad ·
                {{ formatAzn(model.baseBoxPrice) }})
              </option>
            </select>
          </div>

          <!-- Colors -->
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label class="mb-1.5 block text-[10px] font-semibold text-ink-muted uppercase">
                Xarici Rəng
              </label>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="color in boxStore.outerColors"
                  :key="color.id"
                  type="button"
                  class="relative h-7 w-7 rounded-full border-2 transition"
                  :class="
                    form.outerColorId === color.id
                      ? 'scale-110 border-gold ring-2 ring-gold/30'
                      : 'border-white shadow-sm hover:scale-105'
                  "
                  :style="{ backgroundColor: color.hex }"
                  :title="color.name"
                  @click="form.outerColorId = color.id"
                >
                  <Check
                    v-if="form.outerColorId === color.id"
                    class="mx-auto h-3.5 w-3.5"
                    :class="color.isLight ? 'text-emerald-deep' : 'text-white'"
                  />
                </button>
              </div>
              <p class="mt-1 text-[10px] text-ink-muted">{{ selectedOuterColor.name }}</p>
            </div>

            <div>
              <label class="mb-1.5 block text-[10px] font-semibold text-ink-muted uppercase">
                Daxili Rəng
              </label>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="color in boxStore.innerColors"
                  :key="color.id"
                  type="button"
                  class="relative h-7 w-7 rounded-full border-2 transition"
                  :class="
                    form.innerColorId === color.id
                      ? 'scale-110 border-gold ring-2 ring-gold/30'
                      : 'border-white shadow-sm hover:scale-105'
                  "
                  :style="{ backgroundColor: color.hex }"
                  :title="color.name"
                  @click="form.innerColorId = color.id"
                >
                  <Check
                    v-if="form.innerColorId === color.id"
                    class="mx-auto h-3.5 w-3.5"
                    :class="color.isLight ? 'text-emerald-deep' : 'text-white'"
                  />
                </button>
              </div>
              <p class="mt-1 text-[10px] text-ink-muted">{{ selectedInnerColor.name }}</p>
            </div>
          </div>

          <!-- Cover & Music (only for supported box models) -->
          <div
            v-if="selectedModel.supportsCoverImage || selectedModel.supportsMusic"
            class="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <div v-if="selectedModel.supportsCoverImage">
              <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
                Qapaq Dizaynı
              </label>
              <select
                v-model="form.coverId"
                class="w-full rounded-xl border border-gold/25 bg-white px-2.5 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
              >
                <option
                  v-for="cover in boxStore.lidCovers"
                  :key="cover.id"
                  :value="cover.id"
                >
                  {{ cover.name }}
                </option>
              </select>
            </div>

            <div v-if="selectedModel.supportsMusic">
              <label class="mb-1 block text-[10px] font-semibold text-ink-muted uppercase">
                Musiqi Modulu
              </label>
              <select
                v-model="form.musicId"
                class="w-full rounded-xl border border-gold/25 bg-white px-2.5 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
              >
                <option :value="null">Musiqisiz</option>
                <option
                  v-for="track in boxStore.musicTracks"
                  :key="track.id"
                  :value="track.id"
                >
                  {{ track.title }} — {{ track.artist }}
                </option>
              </select>
            </div>
          </div>
        </div>

        <!-- Chocolate Composition Picker -->
        <div class="space-y-3 rounded-2xl border border-gold/20 bg-ivory/75 p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-emerald-deep">
              <Cookie class="h-3.5 w-3.5 text-gold-deep" />
              <span>Şokolad Tərkibi ({{ filledChocolatesCount }} / {{ maxSlots }})</span>
            </div>
            <div class="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                class="font-semibold text-emerald-primary hover:underline"
                @click="fillAssorted"
              >
                Assorti doldur
              </button>
              <span class="text-gold/40">·</span>
              <button
                type="button"
                class="font-medium text-ink-muted hover:text-danger"
                @click="clearChocolates"
              >
                Təmizlə
              </button>
            </div>
          </div>

          <p class="text-[11px] text-ink-muted">
            Qutuya əlavə etmək üçün şokoladın üzərinə klikləyin:
          </p>

          <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button
              v-for="ch in boxStore.activeChocolates"
              :key="ch.id"
              type="button"
              class="flex items-center gap-2 rounded-xl border border-gold/20 bg-white p-2 text-left transition hover:border-gold hover:bg-gold-pale/25 disabled:opacity-40"
              :disabled="filledChocolatesCount >= maxSlots"
              @click="addChocolateToSet(ch.id)"
            >
              <div
                class="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden border border-gold/20 bg-alabaster"
                :class="isPngCutoutChocolate(ch) ? 'rounded-lg p-0.5' : 'rounded-full'"
              >
                <img
                  :src="ch.imageUrl"
                  :alt="ch.name"
                  class="h-full w-full"
                  :class="isPngCutoutChocolate(ch) ? 'object-contain' : 'rounded-full object-cover'"
                  :style="{ filter: ch.imageFilter ?? 'none' }"
                />
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate text-[10px] font-semibold text-emerald-deep">{{ ch.name }}</p>
                <p class="text-[9px] text-gold-deep">{{ formatAzn(ch.price) }}</p>
              </div>
            </button>
          </div>

          <!-- Current Set Summary Chips -->
          <div v-if="chocolateSummary.length > 0" class="flex flex-wrap gap-1.5 pt-1">
            <button
              v-for="item in chocolateSummary"
              :key="item.chocolate.id"
              type="button"
              class="inline-flex items-center gap-1 rounded-full border border-emerald-primary/25 bg-emerald-soft px-2.5 py-1 text-[10px] font-medium text-emerald-deep transition hover:border-danger/40 hover:bg-danger/10"
              title="1 ədəd çıxartmaq üçün klikləyin"
              @click="removeOneChocolateFromSet(item.chocolate.id)"
            >
              <span>{{ item.chocolate.name }} × {{ item.qty }}</span>
              <X class="h-3 w-3 opacity-65" />
            </button>
          </div>
          <p v-else class="text-[11px] italic text-ink-muted">
            Hələ şokolad əlavə edilməyib.
          </p>
        </div>

        <!-- Optional Lid Text -->
        <div class="space-y-3 rounded-2xl border border-gold/20 bg-ivory/75 p-4">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2 text-xs font-semibold text-emerald-deep">
              <Sparkles class="h-3.5 w-3.5 text-gold-deep" />
              <span>Standart Qapaq Yazısı</span>
            </div>
            <label class="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-emerald-deep">
              <input
                v-model="form.lidTextEnabled"
                type="checkbox"
                class="h-3.5 w-3.5 rounded accent-emerald-primary"
              />
              <span>Aktiv et</span>
            </label>
          </div>

          <div v-if="form.lidTextEnabled" class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              v-model="form.lidTitle"
              type="text"
              placeholder="Başlıq (məs: Sevgi ilə)"
              class="rounded-xl border border-gold/25 bg-white px-3 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
            />
            <input
              v-model="form.lidSubtitle"
              type="text"
              placeholder="Alt yazı (məs: Xarıbülbül)"
              class="rounded-xl border border-gold/25 bg-white px-3 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
            />
            <select
              v-model="form.lidFontFamily"
              class="rounded-xl border border-gold/25 bg-white px-3 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
            >
              <option value="display">Klassik Serif</option>
              <option value="script">Zərif Əl Yazısı</option>
              <option value="sans">Minimal Modern</option>
            </select>
            <select
              v-model="form.lidColorId"
              class="rounded-xl border border-gold/25 bg-white px-3 py-2 text-xs text-emerald-deep outline-none focus:border-gold"
            >
              <option v-for="c in LID_TEXT_COLORS" :key="c.id" :value="c.id">
                {{ c.name }}
              </option>
            </select>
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
            <span>Müştəri tərəfində görünsün</span>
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
            <span>{{ isEditing ? 'Seti Yenilə' : 'Seti Əlavə Et' }}</span>
          </GoldButton>
        </div>
      </form>

      <!-- Right: Live Client Card Preview -->
      <aside class="space-y-4 lg:col-span-5">
        <div class="rounded-3xl border border-gold/25 bg-white p-5 sm:p-6">
          <h3 class="font-display text-base font-semibold text-emerald-deep">
            Müştəri Kartı Önizləməsi
          </h3>
          <p class="mt-0.5 text-[11px] text-ink-muted">
            Ana səhifədə müştərilərə necə görünəcək
          </p>

          <article
            class="mt-4 overflow-hidden rounded-2xl border border-gold/25 bg-ivory shadow-[0_14px_30px_-20px_rgba(11,51,40,0.35)]"
          >
            <div class="relative aspect-[4/3] w-full overflow-hidden bg-alabaster">
              <img
                v-if="form.imageUrl"
                :src="form.imageUrl"
                :alt="form.name || 'Hazır qutu seti'"
                class="h-full w-full object-cover"
              />
              <div v-else class="flex h-full w-full items-center justify-center">
                <FileImage class="h-8 w-8 text-gold/40" />
              </div>

              <span
                v-if="form.badge.trim()"
                class="absolute top-3 left-3 rounded-full bg-emerald-deep/92 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-gold-light shadow-sm"
              >
                {{ form.badge.trim() }}
              </span>

              <span
                v-if="selectedModel.supportsMusic && selectedMusic"
                class="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/92 px-2 py-1 text-[10px] font-semibold text-emerald-deep shadow-sm"
              >
                <Music class="h-3 w-3 text-gold-deep" />
                Musiqili
              </span>
            </div>

            <div class="space-y-3 bg-white p-4">
              <div>
                <h4 class="font-display text-base font-semibold text-emerald-deep">
                  {{ form.name.trim() || 'Hazır Qutu Setinin Adı' }}
                </h4>
                <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                  {{
                    form.description.trim() ||
                    'Setin qısa təsviri, qutu modeli və daxilindəki şokolad haqqında məlumat burada görünəcək.'
                  }}
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span class="rounded-full bg-emerald-soft px-2 py-0.5 font-semibold text-emerald-deep">
                  {{ selectedModel.shortName }}
                </span>
                <span class="rounded-full bg-gold-pale px-2 py-0.5 font-semibold text-gold-deep">
                  {{ filledChocolatesCount }} şokolad
                </span>
                <span
                  class="inline-flex items-center gap-1 rounded-full border border-gold/25 bg-ivory px-2 py-0.5 text-ink-muted"
                >
                  <span
                    class="h-2.5 w-2.5 rounded-full border border-black/15"
                    :style="{ backgroundColor: selectedOuterColor.hex }"
                  />
                  {{ selectedOuterColor.name }}
                </span>
              </div>

              <div class="flex items-end justify-between border-t border-gold/15 pt-3">
                <div>
                  <span
                    v-if="previewComparePrice"
                    class="block text-[11px] text-ink-muted line-through"
                  >
                    {{ formatAzn(previewComparePrice) }}
                  </span>
                  <span class="font-display text-lg font-bold text-emerald-deep">
                    {{ formatAzn(Number(form.price) || 0) }}
                  </span>
                </div>
                <span
                  class="inline-flex items-center gap-1 rounded-full emerald-luxury-bg px-3.5 py-1.5 text-[11px] font-semibold text-white"
                >
                  <Gift class="h-3.5 w-3.5 text-gold-light" />
                  Sifariş Et
                </span>
              </div>
            </div>
          </article>
        </div>

        <div class="rounded-2xl border border-gold/20 bg-emerald-mist/65 p-4 text-[11px] leading-relaxed text-ink-muted">
          <p class="font-semibold text-emerald-deep">Necə işləyir?</p>
          <ul class="mt-1.5 list-disc space-y-1 pl-4">
            <li>Əlavə edilən aktiv setlər dərhal <strong>ana səhifədə</strong> və dizaynerin <strong>1-ci addımında (Qutu)</strong> görünür.</li>
            <li>Müştəri <strong>"Sifariş Et"</strong> kliklədikdə set birbaşa sifariş səhifəsinə hazır mətn və sabit set qiyməti ilə açılır.</li>
            <li>Müştəri <strong>"Özəlləşdir"</strong> kliklədikdə eyni set 3D dizaynerdə açılır və istədiyi dəyişikliyi edə bilir.</li>
            <li>Backend qoşmaq üçün <code class="rounded bg-white px-1 py-0.5 text-[10px]">src/services/readySetsCatalog.ts</code> faylını əvəzləmək kifayətdir.</li>
          </ul>
        </div>
      </aside>
    </section>

    <!-- Existing Ready Box Sets List -->
    <section class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-semibold text-emerald-deep">
            Mövcud Hazır Qutu Setləri ({{ boxStore.readyBoxSets.length }})
          </h2>
          <p class="text-xs text-ink-muted">
            İstənilən seti redaktə edə, gizlədə və ya silə bilərsiniz
          </p>
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-white px-3.5 py-2 text-xs font-medium text-ink-muted transition hover:border-gold hover:text-emerald-deep"
          @click="handleResetDemo"
        >
          <RotateCcw class="h-3.5 w-3.5 text-gold-deep" />
          <span>Demo Setləri Bərpa Et</span>
        </button>
      </div>

      <div
        v-if="boxStore.readyBoxSets.length === 0"
        class="rounded-2xl border border-dashed border-gold/35 bg-white/70 p-8 text-center text-xs text-ink-muted"
      >
        Hələ hazır qutu seti əlavə edilməyib. Yuxarıdakı formdan yeni set yarada və ya demo setləri bərpa edə bilərsiniz.
      </div>

      <div v-else class="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <article
          v-for="set in boxStore.readyBoxSets"
          :key="set.id"
          class="flex items-center gap-3.5 rounded-2xl border bg-white p-3.5 transition"
          :class="
            set.isActive === false
              ? 'border-gold/15 opacity-60'
              : editingId === set.id
                ? 'border-gold ring-1 ring-gold shadow-gold'
                : 'border-gold/20 hover:border-gold/50'
          "
        >
          <div class="h-18 w-22 shrink-0 overflow-hidden rounded-xl border border-gold/25 bg-alabaster">
            <img
              :src="set.imageUrl"
              :alt="set.name"
              class="h-full w-full object-cover"
            />
          </div>

          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <h3 class="truncate text-xs font-semibold text-emerald-deep">{{ set.name }}</h3>
              <span
                v-if="set.badge"
                class="rounded bg-gold-pale px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-gold-deep uppercase"
              >
                {{ set.badge }}
              </span>
              <span
                v-if="set.isDemo"
                class="rounded bg-alabaster px-1.5 py-0.5 text-[8px] font-semibold text-ink-muted uppercase"
              >
                Demo
              </span>
              <span
                v-if="set.isActive === false"
                class="rounded bg-danger/10 px-1.5 py-0.5 text-[8px] font-semibold text-danger uppercase"
              >
                Gizli
              </span>
            </div>

            <p class="line-clamp-1 text-[11px] text-ink-muted">{{ set.description }}</p>

            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
              <span class="font-bold text-gold-deep">{{ formatAzn(set.price) }}</span>
              <span
                v-if="set.compareAtPrice && set.compareAtPrice > set.price"
                class="text-[10px] text-ink-muted line-through"
              >
                {{ formatAzn(set.compareAtPrice) }}
              </span>
              <span class="text-ink-muted">· {{ getBoxModelName(set.boxModelId) }}</span>
              <span class="text-ink-muted">· {{ getSetChocolateCount(set) }} şok.</span>
              <span v-if="setSupportsMusic(set)" class="text-emerald-primary">· Musiqili</span>
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              class="flex h-8 w-8 items-center justify-center rounded-full border border-gold/25 bg-ivory text-emerald-deep transition hover:border-gold hover:bg-gold-pale/50"
              :title="set.isActive === false ? 'Aktiv et' : 'Gizlət'"
              @click="boxStore.toggleReadyBoxSetActive(set.id)"
            >
              <Eye v-if="set.isActive !== false" class="h-3.5 w-3.5" />
              <EyeOff v-else class="h-3.5 w-3.5 text-ink-muted" />
            </button>
            <button
              type="button"
              class="flex h-8 w-8 items-center justify-center rounded-full border border-gold/25 bg-ivory text-emerald-deep transition hover:border-gold hover:bg-gold-pale/50"
              title="Redaktə et"
              @click="startEdit(set)"
            >
              <Pencil class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              class="flex h-8 w-8 items-center justify-center rounded-full border border-gold/25 bg-ivory text-ink-muted transition hover:border-danger/45 hover:bg-danger/10 hover:text-danger"
              title="Sil"
              @click="handleDelete(set)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>
