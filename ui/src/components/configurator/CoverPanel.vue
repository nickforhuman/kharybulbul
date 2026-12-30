<script setup lang="ts">
import { ref } from 'vue'
import { Check, ImagePlus, Trash2, UploadCloud } from '@lucide/vue'
import { TEXTURE_ASSETS } from '@/data/catalog.demo'
import { useBoxStore } from '@/stores/boxStore'
import { formatAzn } from '@/utils/formatOrder'

const boxStore = useBoxStore()
const isDragging = ref(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const uploadError = ref('')

function handleFileSelect(file: File | undefined) {
  uploadError.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    uploadError.value = 'Zəhmət olmasa yalnız şəkil faylı (JPG, PNG, WEBP) seçin.'
    return
  }
  if (file.size > 10 * 1024 * 1024) {
    uploadError.value = 'Şəkil ölçüsü maksimum 10 MB ola bilər.'
    return
  }
  boxStore.uploadCustomCover(file)
}

function onInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  handleFileSelect(input.files?.[0])
  input.value = ''
}

function onDrop(event: DragEvent) {
  isDragging.value = false
  handleFileSelect(event.dataTransfer?.files?.[0])
}
</script>

<template>
  <div class="space-y-6">
    <!-- Customer custom lid image uploader -->
    <section class="space-y-3">
      <div>
        <h3 class="font-display text-lg font-semibold text-emerald-deep">
          Öz Şəklinizi Yükləyin
        </h3>
        <p class="text-xs text-ink-muted">
          Qutu qapağında görünməsini istədiyiniz özəl şəkli və ya xatirəni əlavə edin
        </p>
      </div>

      <div
        class="relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition-all duration-250"
        :class="
          isDragging
            ? 'border-gold bg-gold-pale/45'
            : boxStore.customCoverUrl
              ? 'border-emerald-primary/40 bg-emerald-soft/45'
              : 'border-gold/35 bg-white hover:border-gold hover:bg-ivory'
        "
        @dragover.prevent="isDragging = true"
        @dragleave.prevent="isDragging = false"
        @drop.prevent="onDrop"
        @click="fileInputRef?.click()"
      >
        <input
          ref="fileInputRef"
          type="file"
          accept="image/*"
          class="hidden"
          @change="onInputChange"
        />

        <template v-if="boxStore.customCoverUrl">
          <div class="flex w-full items-center gap-3 text-left">
            <img
              :src="boxStore.customCoverUrl"
              alt="Yüklənmiş qapaq şəkli"
              class="h-14 w-12 shrink-0 rounded-lg border border-gold/40 object-cover shadow-sm"
            />
            <div class="min-w-0 flex-1">
              <p class="truncate text-xs font-semibold text-emerald-deep">
                {{ boxStore.customCoverName || 'Özəl qapaq şəkli' }}
              </p>
              <p class="text-[11px] text-ink-muted">
                Dəyişmək üçün klikləyin · +{{ formatAzn(6) }}
              </p>
            </div>
            <button
              type="button"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-danger/20 bg-white text-danger transition hover:bg-danger hover:text-white"
              title="Şəkli sil"
              @click.stop="boxStore.clearCustomCover()"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </template>

        <template v-else>
          <div
            class="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-gold-pale text-gold-deep"
          >
            <UploadCloud class="h-5 w-5" />
          </div>
          <p class="text-xs font-semibold text-emerald-deep">
            Şəkli bura sürükləyin və ya seçin
          </p>
          <p class="mt-1 text-[11px] text-ink-muted">
            PNG, JPG, WEBP · Maks. 10 MB
          </p>
        </template>
      </div>

      <p v-if="uploadError" class="text-xs font-medium text-danger">
        {{ uploadError }}
      </p>

      <!-- Image framing controls when any cover image is active -->
      <div
        v-if="boxStore.activeCoverImageUrl"
        class="space-y-3 rounded-2xl border border-gold/20 bg-white p-3.5"
      >
        <div class="flex items-center justify-between text-xs">
          <span class="font-medium text-emerald-deep">Şəkil Şəffaflığı</span>
          <span class="font-semibold text-gold-deep">{{ boxStore.coverImageOpacity }}%</span>
        </div>
        <input
          v-model.number="boxStore.coverImageOpacity"
          type="range"
          min="30"
          max="100"
          class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-alabaster accent-emerald-primary"
        />

        <div class="flex items-center justify-between gap-2 pt-1">
          <span class="text-xs font-medium text-emerald-deep">Yerləşmə</span>
          <div class="inline-flex rounded-full bg-alabaster p-0.5">
            <button
              type="button"
              class="rounded-full px-3 py-1 text-[11px] font-medium transition"
              :class="
                boxStore.coverImageFit === 'cover'
                  ? 'emerald-luxury-bg text-white shadow-sm'
                  : 'text-ink-muted'
              "
              @click="boxStore.coverImageFit = 'cover'"
            >
              Tam Doldur
            </button>
            <button
              type="button"
              class="rounded-full px-3 py-1 text-[11px] font-medium transition"
              :class="
                boxStore.coverImageFit === 'contain'
                  ? 'emerald-luxury-bg text-white shadow-sm'
                  : 'text-ink-muted'
              "
              @click="boxStore.coverImageFit = 'contain'"
            >
              Tam Sığdır
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Admin preset lid cover gallery -->
    <section class="space-y-3 border-t border-gold/18 pt-5">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-display text-base font-semibold text-emerald-deep">
            Hazır Qapaq Dizaynları
          </h3>
          <p class="text-xs text-ink-muted">
            Admin paneldən əlavə olunan kolleksiya dizaynları
          </p>
        </div>
        <ImagePlus class="h-4 w-4 text-gold-deep" />
      </div>

      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="cover in boxStore.lidCovers"
          :key="cover.id"
          type="button"
          class="group overflow-hidden rounded-2xl border bg-white text-left transition-all duration-200"
          :class="
            !boxStore.customCoverUrl && boxStore.selectedCoverId === cover.id
              ? 'border-gold ring-1 ring-gold shadow-gold'
              : 'border-gold/20 hover:border-gold/55'
          "
          @click="boxStore.selectPresetCover(cover.id)"
        >
          <div class="relative aspect-[3/4] w-full overflow-hidden bg-alabaster">
            <img
              v-if="cover.imageUrl"
              :src="cover.imageUrl"
              :alt="cover.name"
              class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div
              v-else
              class="relative flex h-full w-full items-center justify-center"
              :style="{ backgroundColor: boxStore.selectedOuterColor.hex }"
            >
              <div
                class="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-50"
                :style="{ backgroundImage: `url(${TEXTURE_ASSETS.linenBase})` }"
              />
              <div
                class="relative h-[78%] w-[78%] rounded-[2px] border border-gold-light/70"
              />
            </div>

            <span
              v-if="!boxStore.customCoverUrl && boxStore.selectedCoverId === cover.id"
              class="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full emerald-luxury-bg text-white shadow-md"
            >
              <Check class="h-3.5 w-3.5" />
            </span>
          </div>

          <div class="space-y-0.5 p-2.5">
            <p class="truncate text-xs font-semibold text-emerald-deep">{{ cover.name }}</p>
            <p class="text-[10px] font-semibold text-gold-deep">
              {{ cover.priceDelta > 0 ? `+${formatAzn(cover.priceDelta)}` : 'Daxildir' }}
            </p>
          </div>
        </button>
      </div>
    </section>
  </div>
</template>
