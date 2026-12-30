<script setup lang="ts">
import { computed } from 'vue'
import { Eraser, Plus, Settings2, Shuffle, Sparkles } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { isAuto3dChocolate, isPngCutoutChocolate } from '@/services/chocolateCatalog'
import { useBoxStore } from '@/stores/boxStore'
import { formatAzn } from '@/utils/formatOrder'

const boxStore = useBoxStore()

const progressPercent = computed(() =>
  boxStore.totalSlots > 0
    ? Math.round((boxStore.filledSlotCount / boxStore.totalSlots) * 100)
    : 0,
)

function countInBox(chocolateId: string): number {
  return boxStore.slotChocolateIds.filter((id) => id === chocolateId).length
}
</script>

<template>
  <div class="space-y-5">
    <!-- Slot progress header -->
    <div class="rounded-2xl border border-gold/25 bg-white p-4 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-display text-lg font-semibold text-emerald-deep">
            Şokolad Seçimi
          </h3>
          <p class="text-[11px] text-ink-muted">
            Seçilmiş şokoladı qutudakı istənilən xanaya klikləyib qoyun
          </p>
        </div>
        <div class="text-right">
          <p class="text-base font-bold text-emerald-deep">
            {{ boxStore.filledSlotCount }}<span class="text-ink-muted font-normal">/{{ boxStore.totalSlots }}</span>
          </p>
          <p class="text-[10px] font-medium text-gold-deep">
            {{ formatAzn(boxStore.prices.chocolatesTotal) }}
          </p>
        </div>
      </div>

      <div class="h-1.5 w-full overflow-hidden rounded-full bg-alabaster">
        <div
          class="gold-foil-bg h-full rounded-full transition-all duration-350"
          :style="{ width: `${progressPercent}%` }"
        />
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-ivory px-3 py-1.5 text-[11px] font-medium text-emerald-deep transition hover:bg-gold-pale/50"
            @click="boxStore.autoAssortChocolates()"
          >
            <Shuffle class="h-3 w-3 text-gold-deep" />
            <span>Qarışıq Doldur</span>
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-gold/25 bg-white px-3 py-1.5 text-[11px] font-medium text-ink-muted transition hover:border-danger/40 hover:text-danger"
            @click="boxStore.clearAllSlots()"
          >
            <Eraser class="h-3 w-3" />
            <span>Boşalt</span>
          </button>
        </div>

        <RouterLink
          to="/admin"
          class="inline-flex items-center gap-1 rounded-full border border-gold/25 bg-ivory px-2.5 py-1.5 text-[10px] font-semibold text-gold-deep transition hover:border-gold hover:bg-gold-pale/45"
          title="Admin paneldən şokolad əlavə et (avtomatik 3D)"
        >
          <Settings2 class="h-3 w-3" />
          <span>3D Əlavə Et</span>
        </RouterLink>
      </div>
    </div>

    <!-- Active chocolate catalog (demo + admin-added PNG options) -->
    <div
      v-if="boxStore.activeChocolates.length === 0"
      class="rounded-2xl border border-dashed border-gold/35 bg-white/80 p-6 text-center"
    >
      <p class="text-xs font-semibold text-emerald-deep">Aktiv şokolad seçənəyi yoxdur</p>
      <p class="mt-1 text-[11px] text-ink-muted">
        Admin paneldən yeni şokolad şəkli əlavə edin — avtomatik 3D model yaradılacaq.
      </p>
      <RouterLink
        to="/admin"
        class="mt-3 inline-flex items-center gap-1.5 rounded-full emerald-luxury-bg px-4 py-2 text-[11px] font-semibold text-white"
      >
        <Settings2 class="h-3.5 w-3.5 text-gold-light" />
        <span>Admin Panelə Keç</span>
      </RouterLink>
    </div>

    <div v-else class="grid grid-cols-1 gap-3">
      <article
        v-for="ch in boxStore.activeChocolates"
        :key="ch.id"
        class="group relative flex items-center gap-3.5 rounded-2xl border bg-white p-3 transition-all duration-200"
        :class="
          boxStore.activeChocolateBrushId === ch.id
            ? 'border-gold bg-gold-pale/25 shadow-[0_10px_24px_-14px_rgba(184,147,66,0.5)]'
            : 'border-gold/20 hover:border-gold/55'
        "
        @click="boxStore.activeChocolateBrushId = ch.id"
      >
        <!-- Transparent PNG cutout preview (unclipped) vs studio asset photo -->
        <div
          v-if="isPngCutoutChocolate(ch)"
          class="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border p-1 transition-transform duration-300 group-hover:scale-105"
          :class="
            boxStore.activeChocolateBrushId === ch.id
              ? 'border-gold bg-ivory'
              : 'border-gold/20 bg-alabaster/55'
          "
        >
          <img
            :src="ch.imageUrl"
            :alt="ch.name"
            class="h-full w-full object-contain drop-shadow-[0_4px_6px_rgba(11,51,40,0.22)]"
            :style="{
              transform: `scale(${ch.imageScale ?? 1})`,
              filter: ch.imageFilter ?? 'none',
            }"
          />
          <span
            v-if="isAuto3dChocolate(ch)"
            class="absolute -top-1 -left-1 rounded bg-emerald-deep px-1 py-0.5 text-[7px] font-bold tracking-wider text-gold-light uppercase"
          >
            3D
          </span>
          <span
            v-else
            class="absolute -top-1 -left-1 rounded bg-emerald-primary px-1 py-0.5 text-[7px] font-bold tracking-wider text-white uppercase"
          >
            PNG
          </span>
        </div>

        <div
          v-else
          class="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border shadow-md transition-transform duration-300 group-hover:scale-105"
          :class="
            boxStore.activeChocolateBrushId === ch.id ? 'border-gold' : 'border-gold/25'
          "
        >
          <img
            :src="ch.imageUrl"
            :alt="ch.name"
            class="h-full w-full object-cover"
            :style="{
              transform: `scale(${ch.imageScale ?? 1})`,
              filter: ch.imageFilter ?? 'none',
            }"
          />
          <span
            v-if="isAuto3dChocolate(ch)"
            class="absolute top-1 left-1 rounded bg-emerald-deep/90 px-1 py-0.5 text-[7px] font-bold tracking-wider text-gold-light uppercase"
          >
            3D
          </span>
        </div>

        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center justify-between gap-2">
            <h4 class="truncate text-xs font-semibold text-emerald-deep">
              {{ ch.name }}
            </h4>
            <span class="shrink-0 text-xs font-bold text-gold-deep">
              {{ formatAzn(ch.price) }}
            </span>
          </div>
          <p class="line-clamp-2 text-[11px] leading-snug text-ink-muted">
            {{ ch.flavorNotes }}
          </p>
          <div class="flex items-center gap-2 pt-1">
            <span
              class="rounded-full bg-emerald-soft px-2 py-0.5 text-[10px] font-medium text-emerald-deep"
            >
              {{ ch.weightGrams }} q
            </span>
            <span
              v-if="countInBox(ch.id) > 0"
              class="rounded-full bg-gold-pale px-2 py-0.5 text-[10px] font-semibold text-gold-deep"
            >
              Qutuda: {{ countInBox(ch.id) }} əd.
            </span>
          </div>
        </div>

        <div class="flex shrink-0 flex-col gap-1.5">
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-full emerald-luxury-bg text-white shadow-sm transition hover:scale-105"
            title="Boş xanaya əlavə et"
            @click.stop="boxStore.addChocolateToNextEmptySlot(ch.id)"
          >
            <Plus class="h-4 w-4" />
          </button>
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-full border border-gold/30 bg-ivory text-gold-deep transition hover:bg-gold-pale"
            title="Bütün qutunu bununla doldur"
            @click.stop="boxStore.fillAllWithChocolate(ch.id)"
          >
            <Sparkles class="h-3.5 w-3.5" />
          </button>
        </div>
      </article>
    </div>
  </div>
</template>
