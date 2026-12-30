<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import gsap from 'gsap'
import { ArrowRight, Gift, Music, SlidersHorizontal, Sparkles } from '@lucide/vue'
import BrandLogo from '@/components/common/BrandLogo.vue'
import GoldButton from '@/components/common/GoldButton.vue'
import { TEXTURE_ASSETS } from '@/data/catalog.demo'
import { useBoxStore } from '@/stores/boxStore'
import type { ReadyBoxSet } from '@/types/box'
import { formatAzn } from '@/utils/formatOrder'

const router = useRouter()
const boxStore = useBoxStore()
const heroRef = ref<HTMLElement | null>(null)
const readySetsRef = ref<HTMLElement | null>(null)

function startDesigning() {
  router.push('/dizayn')
}

function scrollToReadySets() {
  readySetsRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function openReadySet(set: ReadyBoxSet, mode: 'checkout' | 'customize') {
  boxStore.applyReadyBoxSet(set.id, mode === 'checkout' ? 'checkout' : 'chocolates')
  router.push('/dizayn')
}

function getBoxModelShortName(id: string): string {
  return boxStore.boxModels.find((m) => m.id === id)?.shortName ?? ''
}

function getOuterColor(id: string) {
  return boxStore.outerColors.find((c) => c.id === id)
}

function getChocolateCount(set: ReadyBoxSet): number {
  return set.chocolateIds.filter((id) => Boolean(id)).length
}

function setHasMusic(set: ReadyBoxSet): boolean {
  const model = boxStore.boxModels.find((m) => m.id === set.boxModelId)
  return Boolean(model?.supportsMusic && set.musicId)
}

onMounted(() => {
  if (!heroRef.value) return
  const items = heroRef.value.querySelectorAll('[data-reveal]')
  gsap.fromTo(
    items,
    { y: 24, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: 0.9,
      stagger: 0.12,
      ease: 'power3.out',
      clearProps: 'transform',
    },
  )
})
</script>

<template>
  <div class="relative min-h-svh w-full overflow-x-clip bg-ivory">
    <!-- Hero Viewport -->
    <main
      class="studio-backdrop relative flex min-h-svh w-full flex-col items-center justify-center overflow-hidden px-6 py-12"
    >
      <!-- Ultra-subtle linen grain background texture -->
      <div
        class="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.16] mix-blend-multiply"
        :style="{ backgroundImage: `url(${TEXTURE_ASSETS.linenBase})` }"
      />

      <!-- Delicate luxury gold architectural perimeter frame -->
      <div
        class="pointer-events-none absolute inset-4 rounded-[20px] border border-gold/25 sm:inset-7"
      />
      <div
        class="pointer-events-none absolute inset-6 rounded-[14px] border border-emerald-deep/[0.07] sm:inset-9"
      />

      <!-- Soft ambient gold & emerald halos -->
      <div
        class="pointer-events-none absolute top-1/2 left-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-55 blur-3xl"
        style="background: radial-gradient(circle, rgba(215,184,106,0.22) 0%, rgba(11,51,40,0.06) 45%, transparent 72%)"
      />

      <!-- Subtle decorative corner accents -->
      <span class="pointer-events-none absolute top-4 left-4 h-7 w-7 rounded-tl-[20px] border-t-2 border-l-2 border-gold/55 sm:top-7 sm:left-7" />
      <span class="pointer-events-none absolute top-4 right-4 h-7 w-7 rounded-tr-[20px] border-t-2 border-r-2 border-gold/55 sm:top-7 sm:right-7" />
      <span class="pointer-events-none absolute bottom-4 left-4 h-7 w-7 rounded-bl-[20px] border-b-2 border-l-2 border-gold/55 sm:bottom-7 sm:left-7" />
      <span class="pointer-events-none absolute bottom-4 right-4 h-7 w-7 rounded-br-[20px] border-b-2 border-r-2 border-gold/55 sm:bottom-7 sm:right-7" />

      <!-- Centered Hero Content -->
      <section
        ref="heroRef"
        class="relative z-10 flex max-w-xl flex-col items-center text-center"
      >
        <div
          data-reveal
          class="mb-7 inline-flex items-center gap-2 rounded-full border border-gold/35 bg-white/80 px-4 py-1.5 text-[11px] font-medium tracking-[0.2em] text-gold-deep uppercase shadow-sm backdrop-blur-sm"
        >
          <Sparkles class="h-3.5 w-3.5 text-gold" />
          <span>Şəxsi Hədiyyə Atelyesi</span>
        </div>

        <!-- Large Centered Logo -->
        <div data-reveal class="mb-8">
          <BrandLogo size="xl" stacked :show-text="true" />
        </div>

        <!-- Refined Divider -->
        <div data-reveal class="mb-6 flex items-center gap-3">
          <span class="h-[1px] w-12 bg-gradient-to-r from-transparent to-gold/70" />
          <span class="h-1.5 w-1.5 rotate-45 bg-gold" />
          <span class="h-[1px] w-12 bg-gradient-to-l from-transparent to-gold/70" />
        </div>

        <!-- Main Call-to-Action Heading -->
        <h1
          data-reveal
          class="font-display text-3xl font-semibold tracking-tight text-emerald-deep sm:text-4xl md:text-5xl"
        >
          Öz qutunu dizayn et
        </h1>

        <p
          data-reveal
          class="mt-4 max-w-md text-sm leading-relaxed text-ink-muted sm:text-[15px]"
        >
          Musiqili qapaq şəkilli və ya standart qutu seçin, rəng və teksturanı özəlləşdirin,
          əl işi şokoladları və musiqini zövqünüzə görə birləşdirin.
        </p>

        <!-- Start Buttons -->
        <div data-reveal class="mt-9 flex flex-wrap items-center justify-center gap-3">
          <GoldButton variant="emerald" size="lg" @click="startDesigning">
            <span>Başlayın</span>
            <ArrowRight
              class="h-4 w-4 text-gold-light transition-transform duration-300 group-hover:translate-x-1"
            />
          </GoldButton>

          <GoldButton
            v-if="boxStore.activeReadyBoxSets.length > 0"
            variant="outline"
            size="lg"
            @click="scrollToReadySets"
          >
            <Gift class="h-4 w-4 text-gold-deep" />
            <span>Hazır Qutu Setləri</span>
          </GoldButton>
        </div>
      </section>

      <!-- Discreet bottom atelier line -->
      <p
        class="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 text-center text-[10px] font-medium tracking-[0.26em] text-ink-muted/75 uppercase sm:bottom-11 whitespace-nowrap"
      >
        Bakı · Lüks Şokolad &amp; Musiqili Hədiyyə Qutuları
      </p>
    </main>

    <!-- Ready-Made Box Sets Section (managed from Admin Panel) -->
    <section
      v-if="boxStore.activeReadyBoxSets.length > 0"
      id="hazir-setler"
      ref="readySetsRef"
      class="relative border-t border-gold/25 bg-ivory px-5 py-16 sm:px-8 lg:py-22"
    >
      <div class="mx-auto max-w-6xl space-y-10">
        <!-- Section Header -->
        <div class="flex flex-col items-center text-center">
          <div
            class="mb-3 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold-pale/60 px-3.5 py-1 text-[10px] font-semibold tracking-[0.2em] text-gold-deep uppercase"
          >
            <Gift class="h-3.5 w-3.5" />
            <span>Hazır Seçimlər</span>
          </div>
          <h2 class="font-display text-2xl font-semibold text-emerald-deep sm:text-3xl md:text-4xl">
            Hazır Qutu Setləri
          </h2>
          <p class="mt-2.5 max-w-xl text-sm leading-relaxed text-ink-muted">
            Peşəkar şəkildə uyğunlaşdırılmış hədiyyə setlərini birbaşa sifariş edin və ya
            öz zövqünüzə görə dizaynerdə dəyişdirin.
          </p>
        </div>

        <!-- Sets Grid -->
        <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <article
            v-for="set in boxStore.activeReadyBoxSets"
            :key="set.id"
            class="group flex flex-col overflow-hidden rounded-3xl border border-gold/25 bg-white shadow-[0_14px_34px_-22px_rgba(11,51,40,0.28)] transition-all duration-300 hover:-translate-y-1 hover:border-gold/65 hover:shadow-[0_22px_42px_-20px_rgba(11,51,40,0.34)]"
          >
            <!-- Photo -->
            <div class="relative aspect-[4/3] w-full overflow-hidden bg-alabaster">
              <img
                :src="set.imageUrl"
                :alt="set.name"
                class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />

              <span
                v-if="set.badge"
                class="absolute top-3.5 left-3.5 rounded-full bg-emerald-deep/92 px-3 py-1 text-[10px] font-semibold tracking-wide text-gold-light shadow-sm backdrop-blur-sm"
              >
                {{ set.badge }}
              </span>

              <span
                v-if="setHasMusic(set)"
                class="absolute top-3.5 right-3.5 inline-flex items-center gap-1 rounded-full bg-white/92 px-2.5 py-1 text-[10px] font-semibold text-emerald-deep shadow-sm backdrop-blur-sm"
              >
                <Music class="h-3 w-3 text-gold-deep" />
                Musiqili
              </span>
            </div>

            <!-- Body -->
            <div class="flex flex-1 flex-col gap-3 p-5">
              <div class="space-y-1.5">
                <h3 class="font-display text-lg font-semibold text-emerald-deep leading-snug">
                  {{ set.name }}
                </h3>
                <p class="line-clamp-2 text-xs leading-relaxed text-ink-muted">
                  {{ set.description }}
                </p>
              </div>

              <!-- Meta pills -->
              <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span class="rounded-full bg-emerald-soft px-2.5 py-0.5 font-semibold text-emerald-deep">
                  {{ getBoxModelShortName(set.boxModelId) }}
                </span>
                <span class="rounded-full bg-gold-pale px-2.5 py-0.5 font-semibold text-gold-deep">
                  {{ getChocolateCount(set) }} şokolad
                </span>
                <span
                  v-if="getOuterColor(set.outerColorId)"
                  class="inline-flex items-center gap-1 rounded-full border border-gold/25 bg-ivory px-2.5 py-0.5 text-ink-muted"
                >
                  <span
                    class="h-2.5 w-2.5 rounded-full border border-black/15"
                    :style="{ backgroundColor: getOuterColor(set.outerColorId)?.hex }"
                  />
                  {{ getOuterColor(set.outerColorId)?.name }}
                </span>
              </div>

              <!-- Price + Actions -->
              <div class="mt-auto space-y-3 border-t border-gold/15 pt-4">
                <div class="flex items-baseline gap-2">
                  <span class="font-display text-xl font-bold text-emerald-deep">
                    {{ formatAzn(set.price) }}
                  </span>
                  <span
                    v-if="set.compareAtPrice && set.compareAtPrice > set.price"
                    class="text-xs text-ink-muted line-through"
                  >
                    {{ formatAzn(set.compareAtPrice) }}
                  </span>
                </div>

                <div class="flex items-center gap-2">
                  <GoldButton
                    variant="emerald"
                    size="sm"
                    class="flex-1"
                    @click="openReadySet(set, 'checkout')"
                  >
                    <Gift class="h-3.5 w-3.5 text-gold-light" />
                    <span>Sifariş Et</span>
                  </GoldButton>

                  <button
                    type="button"
                    class="inline-flex items-center justify-center gap-1 rounded-full border border-gold/35 bg-white px-3 py-2 text-xs font-medium text-emerald-deep transition hover:border-gold hover:bg-gold-pale/45"
                    title="3D dizaynerdə özəlləşdir"
                    @click="openReadySet(set, 'customize')"
                  >
                    <SlidersHorizontal class="h-3.5 w-3.5 text-gold-deep" />
                    <span>Özəlləşdir</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>

    <footer class="border-t border-gold/20 bg-white/80 px-6 py-6 text-center text-[11px] text-ink-muted">
      © Xarıbülbül — Lüks Şokolad &amp; Musiqili Hədiyyə Qutuları
    </footer>
  </div>
</template>
