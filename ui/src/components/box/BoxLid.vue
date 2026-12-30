<script setup lang="ts">
import { computed } from 'vue'
import logoUrl from '@/assets/images/logo.jpg'
import { LID_TEXT_COLORS } from '@/config/box.config'
import { TEXTURE_ASSETS } from '@/data/catalog.demo'
import { useBoxStore } from '@/stores/boxStore'

const boxStore = useBoxStore()

const isChest = computed(() => boxStore.selectedBoxModel.boxStyle === 'chest-hinged')
const isSlim = computed(() => boxStore.selectedBoxModel.boxStyle === 'sliding-slim')

const textColorObj = computed(
  () => LID_TEXT_COLORS.find((c) => c.id === boxStore.lidText.colorId) ?? LID_TEXT_COLORS[0]!,
)

const fontClass = computed(() => {
  switch (boxStore.lidText.fontFamily) {
    case 'script':
      return isSlim.value
        ? 'font-script text-[26px] leading-[1.08]'
        : 'font-script text-[40px] leading-[1.08]'
    case 'sans':
      return isSlim.value
        ? 'font-sans text-[14px] font-semibold uppercase tracking-[0.18em] leading-tight'
        : 'font-sans text-[22px] font-semibold uppercase tracking-[0.2em] leading-tight'
    default:
      return isSlim.value
        ? 'font-display text-[18px] font-semibold tracking-[0.06em] leading-[1.2]'
        : 'font-display text-[28px] font-semibold tracking-[0.06em] leading-[1.15]'
  }
})

const positionClass = computed(() => {
  switch (boxStore.lidText.position) {
    case 'top':
      return isChest.value ? 'justify-start pt-10' : 'justify-start pt-12'
    case 'bottom':
      return isChest.value ? 'justify-end pb-10' : 'justify-end pb-14'
    default:
      return 'justify-center'
  }
})

const hasVisibleText = computed(
  () =>
    boxStore.lidText.enabled &&
    Boolean(
      boxStore.lidText.title.trim() ||
        boxStore.lidText.subtitle.trim() ||
        boxStore.lidText.dedication.trim(),
    ),
)

const textureBlendStyle = computed(() => {
  const color = boxStore.selectedOuterColor
  if (color.finish === 'foil' && color.textureUrl) {
    return {
      backgroundImage: `url(${color.textureUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  return {
    backgroundColor: color.hex,
  }
})

const brandToneClass = computed(() =>
  boxStore.selectedOuterColor.id === 'sky-azure'
    ? 'text-[#3c2d17]'
    : boxStore.selectedOuterColor.isLight
      ? 'text-gold-deep'
      : 'text-[#e5c266]',
)

const borderGoldClass = computed(() =>
  boxStore.selectedOuterColor.id === 'sky-azure'
    ? 'border-[#b08328]/85'
    : 'border-[#dfb85a]/85',
)
</script>

<template>
  <div
    class="relative h-full w-full overflow-hidden select-none"
    :class="isChest ? 'rounded-[4px]' : 'rounded-[3px]'"
    :style="textureBlendStyle"
  >
    <!-- Realistic paper/linen/velvet/satin surface texture -->
    <div
      v-if="boxStore.selectedOuterColor.finish === 'linen' || boxStore.selectedOuterColor.finish === 'velvet'"
      class="pointer-events-none absolute inset-0 bg-cover bg-center mix-blend-multiply"
      :class="boxStore.selectedOuterColor.finish === 'velvet' ? 'opacity-55' : 'opacity-42'"
      :style="{ backgroundImage: `url(${TEXTURE_ASSETS.linenBase})` }"
    />

    <!-- Sleek satin metallic sheen for the Musical Hinged Chest Box -->
    <div
      v-if="boxStore.selectedOuterColor.finish === 'satin'"
      class="pointer-events-none absolute inset-0"
      style="
        background:
          linear-gradient(132deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 38%, rgba(0,0,0,0.08) 70%, rgba(0,0,0,0.22) 100%);
      "
    />

    <!-- Soft velvet nap lighting gradient -->
    <div
      v-if="boxStore.selectedOuterColor.finish === 'velvet'"
      class="pointer-events-none absolute inset-0"
      style="
        background:
          radial-gradient(ellipse 90% 70% at 28% 22%, rgba(255,255,255,0.16) 0%, transparent 55%),
          radial-gradient(ellipse 80% 70% at 80% 85%, rgba(0,0,0,0.28) 0%, transparent 60%);
      "
    />

    <!-- ════════════════════════════════════════════════════════════════
         BOX 1: HINGED MUSICAL & LID-IMAGE CHEST BOX (NO card drawer)
         ════════════════════════════════════════════════════════════════ -->
    <template v-if="isChest">
      <!-- Top pair of brass hinges -->
      <div class="pointer-events-none absolute top-0 left-10 z-20 flex h-[6px] w-10 gap-[2px] rounded-b-[2px] gold-foil-bg shadow-sm">
        <span class="h-full flex-1 border-r border-black/25" />
        <span class="h-full flex-1 border-r border-black/25" />
        <span class="h-full flex-1" />
      </div>
      <div class="pointer-events-none absolute top-0 right-10 z-20 flex h-[6px] w-10 gap-[2px] rounded-b-[2px] gold-foil-bg shadow-sm">
        <span class="h-full flex-1 border-r border-black/25" />
        <span class="h-full flex-1 border-r border-black/25" />
        <span class="h-full flex-1" />
      </div>

      <!-- Subtle front brass latch clasp tab at bottom center -->
      <div
        class="pointer-events-none absolute bottom-0 left-1/2 z-20 h-[7px] w-8 -translate-x-1/2 rounded-t-[2px] gold-foil-bg shadow-sm"
      />

      <!-- Recessed gold-framed square lid artwork window -->
      <div
        class="absolute inset-5 overflow-hidden rounded-[2px] border-[4px] border-[#c8a045] bg-[#e9e8e4]"
        style="
          box-shadow:
            inset 0 2px 10px rgba(0,0,0,0.28),
            0 1px 0 rgba(255,255,255,0.45),
            0 0 0 1px rgba(96,68,16,0.55);
        "
      >
        <img
          v-if="boxStore.activeCoverImageUrl"
          :src="boxStore.activeCoverImageUrl"
          alt="Qutu qapaq dizaynı"
          class="pointer-events-none absolute inset-0 h-full w-full transition-all duration-500"
          :class="boxStore.coverImageFit === 'contain' ? 'object-contain p-3 bg-white' : 'object-cover'"
          :style="{ opacity: boxStore.coverImageOpacity / 100 }"
        />
        <!-- Plain metallic inner lid panel with fine gold border if "no cover image" selected -->
        <div
          v-else
          class="absolute inset-0 flex items-center justify-center"
          :style="{ backgroundColor: boxStore.selectedOuterColor.hex }"
        >
          <div class="h-[84%] w-[84%] rounded-[2px] border border-gold-light/60" />
          <img
            :src="logoUrl"
            alt="Xarı Bülbül"
            class="absolute h-16 w-16 rounded-full border border-gold/40 bg-white/90 object-contain p-1.5 opacity-90 shadow-md"
          />
        </div>

        <!-- Subtle glass reflection over framed lid artwork -->
        <div
          class="pointer-events-none absolute inset-0"
          style="
            background: linear-gradient(128deg, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0.03) 36%, transparent 62%, rgba(0,0,0,0.14) 100%);
          "
        />

        <!-- Optional lid text overlay inside the frame -->
        <div
          v-if="hasVisibleText"
          class="relative z-10 flex h-full w-full flex-col items-center px-6 text-center transition-all duration-300"
          :class="positionClass"
        >
          <div
            v-if="boxStore.activeCoverImageUrl"
            class="pointer-events-none absolute inset-x-4 top-1/2 h-32 -translate-y-1/2 rounded-full bg-black/30 blur-2xl"
          />
          <div class="relative z-10 max-w-full space-y-1.5">
            <p
              v-if="boxStore.lidText.subtitle.trim()"
              class="text-[10px] font-medium tracking-[0.26em] uppercase opacity-95"
              :class="textColorObj.cssClass"
            >
              {{ boxStore.lidText.subtitle }}
            </p>
            <h3
              v-if="boxStore.lidText.title.trim()"
              class="break-words transition-all duration-300"
              :class="[fontClass, textColorObj.cssClass]"
            >
              {{ boxStore.lidText.title }}
            </h3>
            <div
              v-if="boxStore.lidText.dedication.trim()"
              class="mx-auto mt-2 max-w-[200px] border-t pt-1.5 text-[10px] italic leading-relaxed opacity-90"
              :class="[
                textColorObj.cssClass,
                boxStore.lidText.colorId === 'emerald' ? 'border-emerald-deep/30' : 'border-gold-light/45',
              ]"
            >
              {{ boxStore.lidText.dedication }}
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ════════════════════════════════════════════════════════════════
         BOXES 2-5: STANDARD SLIDING SLEEVE BOXES (Gold Foil Branding)
         ════════════════════════════════════════════════════════════════ -->
    <template v-else>
      <!-- Signature thin gold perimeter foil frame (matches photos 2-5) -->
      <div
        class="pointer-events-none absolute inset-[6px] rounded-[1px] border-[2px]"
        :class="borderGoldClass"
      />

      <!-- Gold pull ribbon accent peeking at top for slim sliding boxes -->
      <div
        v-if="isSlim"
        class="pointer-events-none absolute top-0 left-1/2 z-20 h-[6px] w-7 -translate-x-1/2 rounded-b-[2px] gold-foil-bg opacity-90 shadow-sm"
      />

      <!-- Classic embossed Xarı Bülbül brand mark (dimmed gently if custom text overlays center) -->
      <div
        class="pointer-events-none absolute inset-0 flex flex-col items-center justify-between px-4 transition-opacity duration-300"
        :class="[
          isSlim ? 'py-9' : 'py-10',
          hasVisibleText ? 'opacity-20' : 'opacity-100',
        ]"
      >
        <div
          class="flex flex-col items-center text-center"
          :class="isSlim ? 'mt-4 gap-2' : 'mt-6 gap-2.5'"
        >
          <div
            class="flex items-center justify-center overflow-hidden rounded-full border border-current/35 bg-white/90 shadow-sm"
            :class="isSlim ? 'h-11 w-11 p-1' : 'h-14 w-14 p-1.5'"
          >
            <img
              :src="logoUrl"
              alt="Xarı Bülbül"
              class="h-full w-full rounded-full object-contain"
            />
          </div>

          <div class="space-y-1" :class="brandToneClass">
            <p
              class="font-script leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)]"
              :class="isSlim ? 'text-[24px]' : 'text-[34px]'"
            >
              Xarı Bülbül
            </p>
            <p
              class="tracking-[0.18em] uppercase opacity-90"
              :class="isSlim ? 'text-[5.5px]' : 'text-[7px]'"
            >
              Boutique de Confiseries au Chocolat
            </p>
            <p
              class="tracking-[0.22em] uppercase opacity-80"
              :class="isSlim ? 'text-[5px]' : 'text-[6.5px]'"
            >
              — Depuis 2018 —
            </p>
          </div>
        </div>

        <!-- Stamped rectangular "Made in Azerbaijan" mark -->
        <div
          class="rounded-[1px] border px-2.5 py-0.5 text-center font-serif tracking-[0.06em]"
          :class="[
            borderGoldClass,
            brandToneClass,
            isSlim ? 'text-[6.5px]' : 'text-[8px]',
          ]"
        >
          Made in Azerbaijan
        </div>
      </div>

      <!-- Optional custom foil-stamped text overlay -->
      <div
        v-if="hasVisibleText"
        class="relative z-10 flex h-full w-full flex-col items-center px-5 text-center transition-all duration-300"
        :class="positionClass"
      >
        <div class="relative z-10 max-w-full space-y-1.5">
          <p
            v-if="boxStore.lidText.subtitle.trim()"
            class="tracking-[0.22em] uppercase opacity-95"
            :class="[textColorObj.cssClass, isSlim ? 'text-[8px]' : 'text-[10px]']"
          >
            {{ boxStore.lidText.subtitle }}
          </p>
          <h3
            v-if="boxStore.lidText.title.trim()"
            class="break-words transition-all duration-300"
            :class="[fontClass, textColorObj.cssClass]"
          >
            {{ boxStore.lidText.title }}
          </h3>
          <div
            v-if="boxStore.lidText.dedication.trim()"
            class="mx-auto mt-1.5 border-t pt-1.5 italic leading-relaxed opacity-90"
            :class="[
              textColorObj.cssClass,
              isSlim ? 'max-w-[110px] text-[9px]' : 'max-w-[200px] text-[10px]',
              boxStore.lidText.colorId === 'emerald' ? 'border-emerald-deep/30' : 'border-gold-light/45',
            ]"
          >
            {{ boxStore.lidText.dedication }}
          </div>
        </div>
      </div>
    </template>

    <!-- Subtle diagonal studio lighting + edge bevel for 3D realism -->
    <div
      class="pointer-events-none absolute inset-0"
      style="
        background:
          linear-gradient(125deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.03) 34%, transparent 58%, rgba(0,0,0,0.16) 100%);
      "
    />

    <div
      class="pointer-events-none absolute inset-0"
      :class="isChest ? 'rounded-[4px]' : 'rounded-[3px]'"
      style="
        box-shadow:
          inset 1px 1px 0 rgba(255,255,255,0.28),
          inset -2px -2px 6px rgba(0,0,0,0.22);
      "
    />
  </div>
</template>
