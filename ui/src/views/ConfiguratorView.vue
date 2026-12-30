<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, ChevronLeft, Settings2 } from '@lucide/vue'
import BoxStage from '@/components/box/BoxStage.vue'
import BrandLogo from '@/components/common/BrandLogo.vue'
import GoldButton from '@/components/common/GoldButton.vue'
import MiniAudioBar from '@/components/common/MiniAudioBar.vue'
import BoxPanel from '@/components/configurator/BoxPanel.vue'
import CheckoutPanel from '@/components/configurator/CheckoutPanel.vue'
import ChocolatePanel from '@/components/configurator/ChocolatePanel.vue'
import ColorPanel from '@/components/configurator/ColorPanel.vue'
import CoverPanel from '@/components/configurator/CoverPanel.vue'
import MusicPanel from '@/components/configurator/MusicPanel.vue'
import StepRail from '@/components/configurator/StepRail.vue'
import TextPanel from '@/components/configurator/TextPanel.vue'
import { useBoxStore } from '@/stores/boxStore'
import { formatAzn } from '@/utils/formatOrder'

const router = useRouter()
const boxStore = useBoxStore()
const panelScrollRef = ref<HTMLElement | null>(null)

const currentStepIndex = computed(() =>
  boxStore.availableSteps.findIndex((s) => s.id === boxStore.activeStep),
)
const currentStepMeta = computed(
  () => boxStore.availableSteps[currentStepIndex.value] ?? boxStore.availableSteps[0]!,
)
const isFirstStep = computed(() => currentStepIndex.value <= 0)
const isLastStep = computed(
  () => currentStepIndex.value >= boxStore.availableSteps.length - 1,
)

function goBackToLanding() {
  router.push('/')
}

function goPrevStep() {
  const prev = boxStore.availableSteps[currentStepIndex.value - 1]
  if (prev) {
    boxStore.setStep(prev.id)
    panelScrollRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function goNextStep() {
  const next = boxStore.availableSteps[currentStepIndex.value + 1]
  if (next) {
    boxStore.setStep(next.id)
    panelScrollRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
  }
}
</script>

<template>
  <div class="flex min-h-svh flex-col bg-ivory text-emerald-deep lg:h-svh lg:overflow-hidden">
    <!-- Top Luxury Studio Header -->
    <header
      class="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-gold/25 bg-white/95 px-4 backdrop-blur-md sm:px-6"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-gold/30 bg-ivory text-emerald-deep transition hover:border-gold hover:bg-gold-pale/50"
          title="Əsas səhifəyə qayıt"
          @click="goBackToLanding"
        >
          <ChevronLeft class="h-4 w-4" />
        </button>

        <button type="button" class="text-left" @click="goBackToLanding">
          <BrandLogo size="sm" />
        </button>
      </div>

      <div class="flex items-center gap-2.5 sm:gap-3.5">
        <MiniAudioBar />

        <RouterLink
          to="/admin"
          class="hidden items-center gap-1.5 rounded-full border border-gold/30 bg-white px-3 py-1.5 text-[11px] font-medium text-emerald-deep transition hover:border-gold hover:bg-gold-pale/45 sm:inline-flex"
          title="Admin panel — PNG şokolad idarəetməsi"
        >
          <Settings2 class="h-3.5 w-3.5 text-gold-deep" />
          <span>Admin</span>
        </RouterLink>

        <div
          class="flex items-center gap-2 rounded-full border border-gold/35 bg-ivory px-3.5 py-1.5 shadow-sm"
        >
          <span class="hidden text-[10px] font-medium tracking-[0.12em] text-ink-muted uppercase sm:inline">
            Cəmi
          </span>
          <span class="font-display text-sm font-bold text-emerald-deep sm:text-base">
            {{ formatAzn(boxStore.prices.grandTotal) }}
          </span>
        </div>
      </div>
    </header>

    <!-- Main Split Configurator Workspace -->
    <div class="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
      <!-- Left / Center: Interactive 2.5D Auto-Zooming Gift Box Stage -->
      <section class="relative h-[430px] w-full shrink-0 sm:h-[500px] lg:h-full lg:flex-1">
        <BoxStage />
      </section>

      <!-- Right: Refined Customization Drawer -->
      <aside
        class="flex w-full flex-col border-t border-gold/25 bg-ivory lg:h-full lg:w-[430px] lg:shrink-0 lg:border-t-0 lg:border-l xl:w-[470px]"
      >
        <!-- Step Navigation Tabs -->
        <StepRail />

        <!-- Current Step Subtitle Strip -->
        <div class="border-b border-gold/15 bg-white/60 px-5 py-3">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[10px] font-semibold tracking-[0.2em] text-gold-deep uppercase">
              Addım {{ currentStepIndex + 1 }} / {{ boxStore.availableSteps.length }}
            </p>
            <p class="text-[11px] font-medium text-emerald-deep/75">
              {{ currentStepMeta.label }}
            </p>
          </div>
          <p class="mt-0.5 text-xs text-ink-muted">
            {{ currentStepMeta.description }}
          </p>
        </div>

        <!-- Scrollable Panel Content -->
        <div ref="panelScrollRef" class="flex-1 overflow-y-auto px-5 py-5">
          <Transition
            mode="out-in"
            enter-active-class="transition duration-250 ease-out"
            enter-from-class="opacity-0 translate-y-2"
            enter-to-class="opacity-100 translate-y-0"
            leave-active-class="transition duration-150 ease-in"
            leave-from-class="opacity-100"
            leave-to-class="opacity-0"
          >
            <BoxPanel v-if="boxStore.activeStep === 'box'" key="box" />
            <ColorPanel v-else-if="boxStore.activeStep === 'color'" key="color" />
            <CoverPanel v-else-if="boxStore.activeStep === 'cover'" key="cover" />
            <TextPanel v-else-if="boxStore.activeStep === 'text'" key="text" />
            <ChocolatePanel v-else-if="boxStore.activeStep === 'chocolates'" key="chocolates" />
            <MusicPanel v-else-if="boxStore.activeStep === 'music'" key="music" />
            <CheckoutPanel v-else key="checkout" />
          </Transition>
        </div>

        <!-- Sticky Bottom Stepper Footer -->
        <footer
          class="flex shrink-0 items-center justify-between gap-3 border-t border-gold/25 bg-white/95 px-5 py-3.5 backdrop-blur-md"
        >
          <GoldButton
            v-if="!isFirstStep"
            variant="outline"
            size="sm"
            @click="goPrevStep"
          >
            <ArrowLeft class="h-3.5 w-3.5" />
            <span>Geri</span>
          </GoldButton>
          <div v-else class="text-[11px] text-ink-muted">
            {{ formatAzn(boxStore.prices.grandTotal) }}
          </div>

          <GoldButton
            v-if="!isLastStep"
            variant="emerald"
            size="sm"
            @click="goNextStep"
          >
            <span>Növbəti: {{ boxStore.availableSteps[currentStepIndex + 1]?.shortLabel }}</span>
            <ArrowRight class="h-3.5 w-3.5 text-gold-light" />
          </GoldButton>
          <span
            v-else
            class="text-xs font-semibold text-gold-deep"
          >
            Yekun: {{ formatAzn(boxStore.prices.grandTotal) }}
          </span>
        </footer>
      </aside>
    </div>
  </div>
</template>
