<script setup lang="ts">
import { computed } from 'vue'
import { Check, Gift, Image as ImageIcon, Music, Package, Sparkles } from '@lucide/vue'
import { useBoxStore } from '@/stores/boxStore'
import type { ReadyBoxSet } from '@/types/box'
import { formatAzn } from '@/utils/formatOrder'

const boxStore = useBoxStore()

const luxuryBoxes = computed(() => boxStore.boxModels.filter((m) => m.tier === 'luxury'))
const standardBoxes = computed(() => boxStore.boxModels.filter((m) => m.tier === 'standard'))

function getSetChocolateCount(set: ReadyBoxSet): number {
  return set.chocolateIds.filter((id) => Boolean(id)).length
}
</script>

<template>
  <div class="space-y-6">
    <!-- Admin-Curated Ready Box Sets Quick Picker -->
    <section
      v-if="boxStore.activeReadyBoxSets.length > 0"
      class="space-y-2.5 border-b border-gold/18 pb-5"
    >
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-display text-base font-semibold text-emerald-deep">
            Hazır Qutu Setləri
          </h3>
          <p class="text-[11px] text-ink-muted">
            Bir kliklə hazır qutu, şokolad və musiqi kombinasiyasını yükləyin
          </p>
        </div>
        <Gift class="h-4 w-4 text-gold-deep" />
      </div>

      <div class="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          v-for="set in boxStore.activeReadyBoxSets"
          :key="set.id"
          type="button"
          class="group flex w-44 shrink-0 flex-col overflow-hidden rounded-2xl border bg-white text-left transition"
          :class="
            boxStore.activeReadySetId === set.id
              ? 'border-gold ring-1 ring-gold shadow-gold'
              : 'border-gold/20 hover:border-gold/60'
          "
          @click="boxStore.applyReadyBoxSet(set.id, 'box')"
        >
          <div class="relative aspect-[16/10] w-full overflow-hidden bg-alabaster">
            <img
              :src="set.imageUrl"
              :alt="set.name"
              class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <span
              v-if="boxStore.activeReadySetId === set.id"
              class="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full emerald-luxury-bg text-white shadow"
            >
              <Check class="h-3 w-3" />
            </span>
            <span
              v-else-if="set.badge"
              class="absolute top-1.5 left-1.5 rounded-full bg-emerald-deep/90 px-1.5 py-0.5 text-[8px] font-semibold text-gold-light"
            >
              {{ set.badge }}
            </span>
          </div>
          <div class="space-y-1 p-2.5">
            <p class="line-clamp-1 text-[11px] font-semibold text-emerald-deep">
              {{ set.name }}
            </p>
            <div class="flex items-center justify-between text-[10px]">
              <span class="font-bold text-gold-deep">{{ formatAzn(set.price) }}</span>
              <span class="text-ink-muted">{{ getSetChocolateCount(set) }} şok.</span>
            </div>
          </div>
        </button>
      </div>
    </section>

    <!-- Featured Musical + Lid-Image Chest Box (Box 1, NO card slot) -->
    <section class="space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-display text-lg font-semibold text-emerald-deep">
            Musiqili &amp; Qapaq Şəkilli Qutu
          </h3>
          <p class="text-xs text-ink-muted">
            Həm musiqi modulu, həm də qapaq şəkli dəstəkləyən xüsusi model (kartsız)
          </p>
        </div>
        <span
          class="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold-pale px-2.5 py-1 text-[10px] font-semibold text-gold-deep"
        >
          <Sparkles class="h-3 w-3" />
          Premium
        </span>
      </div>

      <button
        v-for="model in luxuryBoxes"
        :key="model.id"
        type="button"
        class="group relative w-full overflow-hidden rounded-2xl border bg-white text-left transition-all duration-250"
        :class="
          boxStore.selectedBoxModelId === model.id
            ? 'border-gold ring-1 ring-gold shadow-[0_14px_30px_-14px_rgba(184,147,66,0.5)]'
            : 'border-gold/25 hover:border-gold/65 hover:shadow-sm'
        "
        @click="boxStore.selectBoxModel(model.id)"
      >
        <div class="flex flex-col sm:flex-row">
          <!-- Real photo of uploaded Box 1 -->
          <div class="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-alabaster sm:aspect-auto sm:w-36">
            <img
              :src="model.previewImageUrl"
              :alt="model.name"
              class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <span
              v-if="boxStore.selectedBoxModelId === model.id"
              class="absolute top-2.5 left-2.5 flex h-6 w-6 items-center justify-center rounded-full emerald-luxury-bg text-white shadow-md"
            >
              <Check class="h-3.5 w-3.5" />
            </span>
          </div>

          <div class="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
            <div class="space-y-1">
              <div class="flex items-start justify-between gap-2">
                <h4 class="text-sm font-semibold text-emerald-deep leading-snug">
                  {{ model.name }}
                </h4>
                <span class="shrink-0 font-display text-sm font-bold text-gold-deep">
                  {{ formatAzn(model.baseBoxPrice) }}
                </span>
              </div>
              <p class="text-[11px] leading-relaxed text-ink-muted">
                {{ model.description }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              <span
                class="inline-flex items-center gap-1 rounded-full bg-emerald-soft px-2 py-0.5 text-[10px] font-semibold text-emerald-deep"
              >
                <Music class="h-2.5 w-2.5" />
                Musiqili
              </span>
              <span
                class="inline-flex items-center gap-1 rounded-full bg-gold-pale px-2 py-0.5 text-[10px] font-semibold text-gold-deep"
              >
                <ImageIcon class="h-2.5 w-2.5" />
                Qapaq şəkilli
              </span>
              <span
                class="rounded-full bg-alabaster px-2 py-0.5 text-[10px] font-medium text-ink-muted"
              >
                Kartsız · {{ model.trayCols * model.trayRows }} əd.
              </span>
            </div>

            <div class="flex items-center justify-between border-t border-gold/15 pt-2 text-[10px] text-ink-muted">
              <span>
                Ölçü: {{ model.physicalWidthCm }} × {{ model.physicalHeightCm }} ×
                {{ model.physicalDepthCm }} sm
              </span>
              <span
                class="font-semibold"
                :class="
                  boxStore.selectedBoxModelId === model.id
                    ? 'text-emerald-primary'
                    : 'text-gold-deep'
                "
              >
                {{ boxStore.selectedBoxModelId === model.id ? 'Seçilib' : 'Seç' }}
              </span>
            </div>
          </div>
        </div>
      </button>
    </section>

    <!-- Standard Sliding Boxes (Images 2-5) -->
    <section class="space-y-3 border-t border-gold/18 pt-5">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-display text-base font-semibold text-emerald-deep">
            Standart Qutular
          </h3>
          <p class="text-xs text-ink-muted">
            Rəng, qapaq yazısı və şokoladları özəlləşdirilə bilən sürüşən qutular
          </p>
        </div>
        <Package class="h-4 w-4 text-gold-deep" />
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          v-for="model in standardBoxes"
          :key="model.id"
          type="button"
          class="group relative flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition-all duration-200"
          :class="
            boxStore.selectedBoxModelId === model.id
              ? 'border-gold ring-1 ring-gold shadow-gold'
              : 'border-gold/20 hover:border-gold/55'
          "
          @click="boxStore.selectBoxModel(model.id)"
        >
          <!-- Real photo -->
          <div class="relative aspect-[16/10] w-full overflow-hidden bg-alabaster">
            <img
              :src="model.previewImageUrl"
              :alt="model.name"
              class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <span
              v-if="boxStore.selectedBoxModelId === model.id"
              class="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full emerald-luxury-bg text-white shadow-md"
            >
              <Check class="h-3.5 w-3.5" />
            </span>
            <span
              class="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-semibold tracking-[0.06em] text-emerald-deep uppercase shadow-sm backdrop-blur-sm"
            >
              Standart
            </span>
          </div>

          <div class="flex flex-1 flex-col justify-between gap-2 p-3">
            <div class="space-y-0.5">
              <p class="text-xs font-semibold text-emerald-deep leading-snug">
                {{ model.shortName }}
              </p>
              <p class="text-[10px] text-ink-muted">
                {{ model.trayCols }}×{{ model.trayRows }} · {{ model.trayCols * model.trayRows }} şokolad · Musiqisiz
              </p>
            </div>

            <div class="flex items-center justify-between pt-1">
              <span class="font-display text-xs font-bold text-gold-deep">
                {{ formatAzn(model.baseBoxPrice) }}
              </span>
              <span class="text-[10px] text-ink-muted">
                {{ model.physicalWidthCm }}×{{ model.physicalHeightCm }} sm
              </span>
            </div>
          </div>
        </button>
      </div>
    </section>

    <!-- Helpful note explaining how customization adapts per box -->
    <div class="rounded-2xl border border-gold/20 bg-white/75 p-3.5 text-[11px] leading-relaxed text-ink-muted">
      <p class="font-semibold text-emerald-deep">Özəlləşdirmə imkanları</p>
      <p class="mt-1">
        <template v-if="boxStore.selectedBoxModel.tier === 'luxury'">
          Seçdiyiniz <strong>Musiqili &amp; Qapaq Şəkilli Sandıqda</strong> rəng, qapaq şəkli,
          qapaq yazısı, {{ boxStore.totalSlots }} ədəd şokolad və musiqi modulu özəlləşdirilə bilər.
          Bu qutuda kart bölməsi yoxdur.
        </template>
        <template v-else>
          Seçdiyiniz <strong>{{ boxStore.selectedBoxModel.name }}</strong> standart modeldir:
          rəng, opsiyonal qapaq yazısı və {{ boxStore.totalSlots }} ədəd şokolad seçimi aktivdir.
          Musiqi və qapaq şəkli yalnız 1-ci (Musiqili Sandıq) modelində mövcuddur.
        </template>
      </p>
    </div>
  </div>
</template>
