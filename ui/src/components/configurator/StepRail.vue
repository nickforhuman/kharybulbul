<script setup lang="ts">
import {
  Check,
  Cookie,
  Image as ImageIcon,
  Music,
  Package,
  Palette,
  ReceiptText,
  Type,
} from '@lucide/vue'
import { useBoxStore } from '@/stores/boxStore'
import type { ConfigStepId } from '@/types/box'

const boxStore = useBoxStore()

const stepIcons: Record<ConfigStepId, typeof Palette> = {
  box: Package,
  color: Palette,
  cover: ImageIcon,
  text: Type,
  chocolates: Cookie,
  music: Music,
  checkout: ReceiptText,
}

const activeIndex = () =>
  boxStore.availableSteps.findIndex((s) => s.id === boxStore.activeStep)
</script>

<template>
  <nav
    class="flex items-center gap-1 overflow-x-auto border-b border-gold/20 bg-white/95 px-2.5 py-2 backdrop-blur-md no-scrollbar sm:px-4"
    aria-label="Dizayn addımları"
  >
    <button
      v-for="(step, idx) in boxStore.availableSteps"
      :key="step.id"
      type="button"
      class="group relative flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition-all duration-250 sm:text-xs"
      :class="
        boxStore.activeStep === step.id
          ? 'emerald-luxury-bg text-white shadow-sm'
          : idx < activeIndex()
            ? 'bg-emerald-soft/75 text-emerald-deep hover:bg-emerald-soft'
            : 'text-ink-muted hover:bg-alabaster hover:text-emerald-deep'
      "
      @click="boxStore.setStep(step.id)"
    >
      <Check
        v-if="idx < activeIndex() && boxStore.activeStep !== step.id"
        class="h-3.5 w-3.5 text-gold-deep"
      />
      <component :is="stepIcons[step.id]" v-else class="h-3.5 w-3.5" />
      <span>{{ step.shortLabel }}</span>
    </button>
  </nav>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>
