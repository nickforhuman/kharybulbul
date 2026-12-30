<script setup lang="ts">
import { computed } from 'vue'
import { Pause, Play, Plus, Sparkles } from '@lucide/vue'
import logoUrl from '@/assets/images/logo.jpg'
import { TEXTURE_ASSETS } from '@/data/catalog.demo'
import { isPngCutoutChocolate } from '@/services/chocolateCatalog'
import { useAudioStore } from '@/stores/audioStore'
import { useBoxStore } from '@/stores/boxStore'

const emit = defineEmits<{
  slotClick: [index: number]
}>()

const boxStore = useBoxStore()
const audioStore = useAudioStore()

const model = computed(() => boxStore.selectedBoxModel)
const isChest = computed(() => model.value.boxStyle === 'chest-hinged')
const isSlim = computed(() => model.value.boxStyle === 'sliding-slim')
const totalCells = computed(() => model.value.trayCols * model.value.trayRows)

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${model.value.trayCols}, minmax(0, 1fr))`,
  gridTemplateRows: `repeat(${model.value.trayRows}, minmax(0, 1fr))`,
}))

const outerBgStyle = computed(() => {
  const c = boxStore.selectedOuterColor
  if (c.finish === 'foil' && c.textureUrl) {
    return {
      backgroundImage: `url(${c.textureUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  return { backgroundColor: c.hex }
})

const innerBgStyle = computed(() => {
  const c = boxStore.selectedInnerColor
  if (c.finish === 'foil' && c.textureUrl) {
    return {
      backgroundImage: `url(${c.textureUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  return { backgroundColor: c.hex }
})

const squareTraySize = computed(() => (model.value.trayCols === 4 ? 292 : 256))
const chocolateSizeClass = computed(() => {
  if (isChest.value) return 'h-[50px] w-[50px]'
  if (isSlim.value) return model.value.trayRows >= 5 ? 'h-[54px] w-[54px]' : 'h-[60px] w-[60px]'
  return model.value.trayCols === 4 ? 'h-[48px] w-[48px]' : 'h-[56px] w-[56px]'
})

const isSelectedTrackPlaying = computed(
  () =>
    Boolean(boxStore.selectedMusic) &&
    audioStore.playingTrackId === boxStore.selectedMusic?.id &&
    audioStore.isPlaying,
)

function handleMedallionPlay() {
  if (boxStore.selectedMusic) {
    audioStore.togglePlay(boxStore.selectedMusic)
  } else {
    boxStore.setStep('music')
  }
}

function handleSlotPress(index: number) {
  boxStore.assignChocolateToSlot(index)
  emit('slotClick', index)
}
</script>

<template>
  <!-- ════════════════════════════════════════════════════════════════
       BOX 1: OPEN HINGED MUSICAL CHEST (Top velvet lid + 4x4 tray, NO card slot!)
       ════════════════════════════════════════════════════════════════ -->
  <div
    v-if="isChest"
    class="relative flex w-[340px] flex-col items-center select-none"
    style="filter: drop-shadow(0 28px 40px rgba(11, 51, 40, 0.34))"
  >
    <!-- OPEN TOP HINGED LID (black velvet default + Xarı Bülbül logo + music module) -->
    <div
      class="relative flex h-[196px] w-[340px] flex-col items-center justify-center rounded-t-[6px] p-3"
      :style="{
        ...outerBgStyle,
        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.32)',
      }"
    >
      <!-- Tiny brass clasp on upper inner rim -->
      <div
        class="pointer-events-none absolute top-0 left-1/2 h-[7px] w-9 -translate-x-1/2 rounded-b-[2px] gold-foil-bg shadow-sm"
      />

      <!-- Interior velvet lid liner -->
      <div
        class="relative flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-[3px] border border-gold/30 px-4 py-3"
        :style="innerBgStyle"
      >
        <div
          v-if="boxStore.selectedInnerColor.finish !== 'foil'"
          class="pointer-events-none absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-45"
          :style="{ backgroundImage: `url(${TEXTURE_ASSETS.linenBase})` }"
        />

        <!-- Gold inner brand header -->
        <div class="relative z-10 flex items-center gap-2">
          <div
            class="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-gold/60 bg-white/95 p-0.5 shadow-sm"
          >
            <img :src="logoUrl" alt="Xarı Bülbül" class="h-full w-full rounded-full object-contain" />
          </div>
          <div class="leading-none">
            <p
              class="font-script text-lg"
              :class="boxStore.selectedInnerColor.isLight ? 'text-emerald-deep' : 'text-[#e5c266]'"
            >
              Xarı Bülbül
            </p>
            <p
              class="text-[6px] tracking-[0.16em] uppercase opacity-75"
              :class="boxStore.selectedInnerColor.isLight ? 'text-emerald-deep' : 'text-gold-light'"
            >
              Depuis 2018 · Kartsız
            </p>
          </div>
        </div>

        <!-- Integrated Music Module Medallion -->
        <button
          type="button"
          class="group relative z-10 flex w-full max-w-[238px] items-center gap-3 rounded-xl border px-3 py-2 text-left transition-all duration-300 hover:-translate-y-0.5"
          :class="[
            boxStore.selectedInnerColor.isLight
              ? 'border-gold/55 bg-white/80 text-emerald-deep shadow-sm hover:bg-white'
              : 'border-gold-light/40 bg-white/8 text-ivory backdrop-blur-[2px] hover:bg-white/14',
            boxStore.activeStep === 'music' && 'ring-2 ring-gold-light/85 shadow-gold',
          ]"
          @click="handleMedallionPlay"
        >
          <div
            class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/60 shadow-md transition-transform duration-300 group-hover:scale-105"
            :style="{
              backgroundImage: `url(${TEXTURE_ASSETS.goldFoil})`,
              backgroundSize: 'cover',
            }"
          >
            <Pause v-if="isSelectedTrackPlaying" class="h-4 w-4 text-emerald-deep" />
            <Play v-else class="h-4 w-4 translate-x-[1px] text-emerald-deep" />
          </div>

          <div class="min-w-0 flex-1 space-y-0.5">
            <p
              class="text-[8.5px] font-semibold tracking-[0.2em] uppercase"
              :class="boxStore.selectedInnerColor.isLight ? 'text-gold-deep' : 'text-gold-light'"
            >
              {{ boxStore.selectedMusic ? 'Musiqi Modulu' : 'Musiqi Əlavə Et' }}
            </p>
            <p class="truncate text-[11px] font-semibold leading-tight">
              {{ boxStore.selectedMusic ? boxStore.selectedMusic.title : 'Seçilməyib' }}
            </p>
            <p class="truncate text-[9px] opacity-75">
              {{ boxStore.selectedMusic ? boxStore.selectedMusic.artist : 'Seçmək üçün klikləyin' }}
            </p>
          </div>

          <div class="flex h-3.5 shrink-0 items-end gap-[2px]">
            <span
              v-for="n in 4"
              :key="n"
              class="w-[2px] rounded-full transition-all"
              :class="[
                isSelectedTrackPlaying ? 'eq-bar h-full' : 'h-1.5 opacity-45',
                boxStore.selectedInnerColor.isLight ? 'bg-gold-deep' : 'bg-gold-light',
              ]"
              :style="{ animationDelay: `${n * 0.12}s` }"
            />
          </div>
        </button>

        <p
          class="relative z-10 text-[8.5px] tracking-[0.18em] uppercase opacity-70"
          :class="boxStore.selectedInnerColor.isLight ? 'text-emerald-deep' : 'text-gold-light'"
        >
          {{ model.physicalWidthCm }}×{{ model.physicalHeightCm }}×{{ model.physicalDepthCm }} sm · {{ totalCells }} şokolad
        </p>
      </div>
    </div>

    <!-- BRASS HINGES BAR (connecting lid and chest base) -->
    <div
      class="relative z-20 flex h-[12px] w-[340px] items-center justify-between px-10"
      :style="{
        background: `linear-gradient(180deg, rgba(0,0,0,0.5) 0%, ${boxStore.selectedOuterColor.edgeHex} 50%, rgba(0,0,0,0.35) 100%)`,
      }"
    >
      <div class="flex h-[10px] w-11 gap-[2px] rounded-[2px] gold-foil-bg shadow-sm">
        <span class="h-full flex-1 border-r border-black/25" />
        <span class="h-full flex-1 border-r border-black/25" />
        <span class="h-full flex-1" />
      </div>
      <div class="flex h-[10px] w-11 gap-[2px] rounded-[2px] gold-foil-bg shadow-sm">
        <span class="h-full flex-1 border-r border-black/25" />
        <span class="h-full flex-1 border-r border-black/25" />
        <span class="h-full flex-1" />
      </div>
    </div>

    <!-- LOWER CHEST BASE: 4x4 gold-cup chocolate tray (NO card compartment!) -->
    <div
      class="relative w-[340px] rounded-b-[4px] p-3"
      :style="{
        ...outerBgStyle,
        boxShadow: 'inset 0 -3px 10px rgba(0,0,0,0.22)',
      }"
    >
      <div
        class="relative rounded-[4px] border border-gold/45 p-2"
        :style="{
          backgroundImage: `url(${TEXTURE_ASSETS.goldFoil})`,
          backgroundSize: 'cover',
          boxShadow: 'inset 0 4px 12px rgba(0,0,0,0.45)',
        }"
      >
        <div class="grid gap-1.5" :style="gridStyle">
          <button
            v-for="idx in totalCells"
            :key="idx - 1"
            type="button"
            class="group relative flex aspect-square items-center justify-center rounded-[6px] transition-all duration-200 focus:outline-none"
            :class="
              boxStore.selectedSlotIndex === idx - 1 && boxStore.activeStep === 'chocolates'
                ? 'ring-2 ring-white ring-offset-1 ring-offset-gold-deep'
                : 'hover:ring-1 hover:ring-white/80'
            "
            :style="{
              background:
                'radial-gradient(circle at 50% 45%, rgba(255,232,162,0.5) 0%, rgba(120,82,18,0.68) 100%)',
              boxShadow: 'inset 0 4px 8px rgba(0,0,0,0.45)',
            }"
            :title="
              boxStore.getChocolateBySlot(idx - 1)
                ? `${idx}. ${boxStore.getChocolateBySlot(idx - 1)!.name} — dəyişmək üçün klikləyin`
                : `${idx}. boş xana — şokolad əlavə etmək üçün klikləyin`
            "
            @click="handleSlotPress(idx - 1)"
          >
            <template v-if="boxStore.getChocolateBySlot(idx - 1)">
              <div
                v-if="isPngCutoutChocolate(boxStore.getChocolateBySlot(idx - 1)!)"
                class="relative flex items-center justify-center transition-transform duration-300 group-hover:scale-105"
                :class="chocolateSizeClass"
              >
                <img
                  :src="boxStore.getChocolateBySlot(idx - 1)!.imageUrl"
                  :alt="boxStore.getChocolateBySlot(idx - 1)!.name"
                  class="h-full w-full object-contain drop-shadow-[0_5px_8px_rgba(0,0,0,0.45)]"
                  :style="{
                    transform: `scale(${boxStore.getChocolateBySlot(idx - 1)!.imageScale ?? 1})`,
                    filter: boxStore.getChocolateBySlot(idx - 1)!.imageFilter ?? 'none',
                  }"
                />
              </div>
              <div
                v-else
                class="relative overflow-hidden rounded-full border border-gold-pale/60 transition-transform duration-300 group-hover:scale-105"
                :class="chocolateSizeClass"
                style="box-shadow: 0 5px 10px rgba(0,0,0,0.5), inset 0 1px 2px rgba(255,255,255,0.25)"
              >
                <img
                  :src="boxStore.getChocolateBySlot(idx - 1)!.imageUrl"
                  :alt="boxStore.getChocolateBySlot(idx - 1)!.name"
                  class="h-full w-full rounded-full object-cover"
                  :style="{
                    transform: `scale(${boxStore.getChocolateBySlot(idx - 1)!.imageScale ?? 1.38})`,
                    filter: boxStore.getChocolateBySlot(idx - 1)!.imageFilter ?? 'none',
                  }"
                />
              </div>
              <span
                class="pointer-events-none absolute right-0.5 bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-emerald-deep opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
              >
                <Sparkles class="h-2.5 w-2.5" />
              </span>
            </template>
            <template v-else>
              <div
                class="flex h-[46px] w-[46px] flex-col items-center justify-center rounded-full border border-dashed border-white/60 text-white/80"
              >
                <Plus class="h-3.5 w-3.5" />
              </div>
            </template>
          </button>
        </div>
      </div>
    </div>

    <!-- Clean Solid Front Wall of Chest (Gold trim line + brass latch, NO card drawer!) -->
    <div
      class="relative flex h-[34px] w-[340px] items-center justify-center rounded-b-[5px]"
      :style="{
        backgroundColor: boxStore.selectedOuterColor.edgeHex,
        boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.25)',
      }"
    >
      <!-- Signature horizontal gold strip -->
      <div class="pointer-events-none absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 gold-foil-bg opacity-90" />
      <!-- Centered brass plaque (explicitly NO card drawer underneath) -->
      <div
        class="relative z-10 flex items-center gap-1.5 rounded-[3px] border border-gold/60 bg-[#18161a] px-2.5 py-0.5 shadow-md"
      >
        <span class="font-script text-[11px] leading-none text-[#e5c266]">Xarı Bülbül</span>
      </div>
      <!-- Brass lock catch at top center of front wall -->
      <div
        class="pointer-events-none absolute -top-[4px] left-1/2 h-[9px] w-7 -translate-x-1/2 rounded-[2px] gold-foil-bg shadow-sm"
      />
    </div>
  </div>

  <!-- ════════════════════════════════════════════════════════════════
       BOXES 2-3: STANDARD SLIM SLIDING SLEEVE BOX (Vertical pull-out tray)
       ════════════════════════════════════════════════════════════════ -->
  <div
    v-else-if="isSlim"
    class="relative flex flex-col items-center select-none"
    style="filter: drop-shadow(0 24px 36px rgba(11, 51, 40, 0.28))"
  >
    <!-- Gold satin pull ribbon tab at top -->
    <div class="h-4 w-8 rounded-t-[6px] border-x-2 border-t-2 border-[#a87e22] gold-foil-bg shadow-inner" />

    <!-- Gold inner sliding tray (1×4 or 1×5) -->
    <div
      class="relative z-10 rounded-t-[3px] border-[5px] border-[#d3ae4f] p-2"
      :style="{
        width: '126px',
        ...innerBgStyle,
        boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.38)',
      }"
    >
      <div class="grid gap-2" :style="gridStyle">
        <button
          v-for="idx in totalCells"
          :key="idx - 1"
          type="button"
          class="group relative flex items-center justify-center rounded-[4px] border border-[#9d7520]/55 p-1 transition-all duration-200 focus:outline-none"
          :class="[
            model.trayRows >= 5 ? 'h-[66px]' : 'h-[74px]',
            boxStore.selectedSlotIndex === idx - 1 && boxStore.activeStep === 'chocolates'
              ? 'ring-2 ring-white ring-offset-1 ring-offset-gold-deep'
              : 'hover:ring-1 hover:ring-white/80',
          ]"
          :style="{
            background:
              'radial-gradient(circle at 50% 42%, rgba(255,244,200,0.32) 0%, rgba(112,78,16,0.5) 100%)',
            boxShadow: 'inset 0 5px 10px rgba(0,0,0,0.42)',
          }"
          :title="
            boxStore.getChocolateBySlot(idx - 1)
              ? `${idx}. ${boxStore.getChocolateBySlot(idx - 1)!.name} — dəyişmək üçün klikləyin`
              : `${idx}. boş xana — şokolad əlavə etmək üçün klikləyin`
          "
          @click="handleSlotPress(idx - 1)"
        >
          <template v-if="boxStore.getChocolateBySlot(idx - 1)">
            <div
              v-if="isPngCutoutChocolate(boxStore.getChocolateBySlot(idx - 1)!)"
              class="relative flex items-center justify-center transition-transform duration-300 group-hover:scale-105"
              :class="chocolateSizeClass"
            >
              <img
                :src="boxStore.getChocolateBySlot(idx - 1)!.imageUrl"
                :alt="boxStore.getChocolateBySlot(idx - 1)!.name"
                class="h-full w-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]"
                :style="{
                  transform: `scale(${boxStore.getChocolateBySlot(idx - 1)!.imageScale ?? 1})`,
                  filter: boxStore.getChocolateBySlot(idx - 1)!.imageFilter ?? 'none',
                }"
              />
            </div>
            <div
              v-else
              class="relative overflow-hidden rounded-full border border-gold-pale/60 transition-transform duration-300 group-hover:scale-105"
              :class="chocolateSizeClass"
              style="box-shadow: 0 6px 12px rgba(0,0,0,0.48)"
            >
              <img
                :src="boxStore.getChocolateBySlot(idx - 1)!.imageUrl"
                :alt="boxStore.getChocolateBySlot(idx - 1)!.name"
                class="h-full w-full rounded-full object-cover"
                :style="{
                  transform: `scale(${boxStore.getChocolateBySlot(idx - 1)!.imageScale ?? 1.38})`,
                  filter: boxStore.getChocolateBySlot(idx - 1)!.imageFilter ?? 'none',
                }"
              />
            </div>
          </template>
          <template v-else>
            <div
              class="flex h-[52px] w-[52px] items-center justify-center rounded-full border border-dashed border-white/65 text-white/85"
            >
              <Plus class="h-4 w-4" />
            </div>
          </template>
        </button>
      </div>
    </div>

    <!-- Bottom outer sleeve mouth peeking out around the slid tray -->
    <div
      class="relative z-20 -mt-1 flex h-[86px] w-[142px] flex-col items-center justify-between overflow-hidden rounded-b-[4px] border-t-2 border-gold/80 px-3 py-3"
      :style="outerBgStyle"
    >
      <div
        v-if="boxStore.selectedOuterColor.finish !== 'foil'"
        class="pointer-events-none absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-42"
        :style="{ backgroundImage: `url(${TEXTURE_ASSETS.linenBase})` }"
      />
      <div class="pointer-events-none absolute inset-[4px] border border-[#e0bc60]/80" />
      <p
        class="relative z-10 font-script text-[18px] leading-none"
        :class="boxStore.selectedOuterColor.id === 'sky-azure' ? 'text-[#3c2d17]' : 'text-[#e5c266]'"
      >
        Xarı Bülbül
      </p>
      <span
        class="relative z-10 rounded-[1px] border border-current/70 px-1.5 py-0.5 text-[6px] tracking-[0.06em]"
        :class="boxStore.selectedOuterColor.id === 'sky-azure' ? 'text-[#3c2d17]' : 'text-[#e5c266]'"
      >
        Made in Azerbaijan
      </span>
    </div>
  </div>

  <!-- ════════════════════════════════════════════════════════════════
       BOXES 4-5: STANDARD SQUARE SLIDING SLEEVE BOX (Left-to-right pull-out tray)
       ════════════════════════════════════════════════════════════════ -->
  <div
    v-else
    class="relative flex items-stretch select-none"
    style="filter: drop-shadow(0 26px 40px rgba(11, 51, 40, 0.3))"
  >
    <!-- LEFT: Fully slid-out Gold Rigid Tray (3×3 or 4×4 interactive cavities) -->
    <div
      class="relative z-10 rounded-l-[4px] border-[6px] border-[#d3ae4f] p-2.5"
      :style="{
        width: `${squareTraySize}px`,
        height: `${squareTraySize}px`,
        ...innerBgStyle,
        boxShadow: 'inset 0 2px 12px rgba(0,0,0,0.42)',
      }"
    >
      <div class="grid h-full w-full gap-1.5" :style="gridStyle">
        <button
          v-for="idx in totalCells"
          :key="idx - 1"
          type="button"
          class="group relative flex items-center justify-center rounded-[4px] border border-[#9d7520]/55 p-1 transition-all duration-200 focus:outline-none"
          :class="
            boxStore.selectedSlotIndex === idx - 1 && boxStore.activeStep === 'chocolates'
              ? 'ring-2 ring-white ring-offset-1 ring-offset-gold-deep'
              : 'hover:ring-1 hover:ring-white/80'
          "
          :style="{
            background:
              'radial-gradient(circle at 50% 42%, rgba(255,244,200,0.3) 0%, rgba(112,78,16,0.52) 100%)',
            boxShadow: 'inset 0 5px 10px rgba(0,0,0,0.42)',
          }"
          :title="
            boxStore.getChocolateBySlot(idx - 1)
              ? `${idx}. ${boxStore.getChocolateBySlot(idx - 1)!.name} — dəyişmək üçün klikləyin`
              : `${idx}. boş xana — şokolad əlavə etmək üçün klikləyin`
          "
          @click="handleSlotPress(idx - 1)"
        >
          <template v-if="boxStore.getChocolateBySlot(idx - 1)">
            <div
              v-if="isPngCutoutChocolate(boxStore.getChocolateBySlot(idx - 1)!)"
              class="relative flex items-center justify-center transition-transform duration-300 group-hover:scale-105"
              :class="chocolateSizeClass"
            >
              <img
                :src="boxStore.getChocolateBySlot(idx - 1)!.imageUrl"
                :alt="boxStore.getChocolateBySlot(idx - 1)!.name"
                class="h-full w-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]"
                :style="{
                  transform: `scale(${boxStore.getChocolateBySlot(idx - 1)!.imageScale ?? 1})`,
                  filter: boxStore.getChocolateBySlot(idx - 1)!.imageFilter ?? 'none',
                }"
              />
            </div>
            <div
              v-else
              class="relative overflow-hidden rounded-full border border-gold-pale/60 transition-transform duration-300 group-hover:scale-105"
              :class="chocolateSizeClass"
              style="box-shadow: 0 6px 12px rgba(0,0,0,0.48)"
            >
              <img
                :src="boxStore.getChocolateBySlot(idx - 1)!.imageUrl"
                :alt="boxStore.getChocolateBySlot(idx - 1)!.name"
                class="h-full w-full rounded-full object-cover"
                :style="{
                  transform: `scale(${boxStore.getChocolateBySlot(idx - 1)!.imageScale ?? 1.38})`,
                  filter: boxStore.getChocolateBySlot(idx - 1)!.imageFilter ?? 'none',
                }"
              />
            </div>
            <span
              class="pointer-events-none absolute right-0.5 bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-emerald-deep opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
            >
              <Sparkles class="h-2.5 w-2.5" />
            </span>
          </template>
          <template v-else>
            <div
              class="flex h-[44px] w-[44px] items-center justify-center rounded-full border border-dashed border-white/65 text-white/85"
            >
              <Plus class="h-3.5 w-3.5" />
            </div>
          </template>
        </button>
      </div>
    </div>

    <!-- RIGHT: Overlapping Outer Sleeve -->
    <div
      class="relative z-20 -ml-1.5 flex w-[166px] shrink-0 flex-col items-center justify-between overflow-hidden rounded-r-[4px] border-l-2 border-gold/80 px-4 py-7"
      :style="{
        ...outerBgStyle,
        boxShadow: '-8px 0 20px rgba(0,0,0,0.24)',
      }"
    >
      <div
        v-if="boxStore.selectedOuterColor.finish !== 'foil'"
        class="pointer-events-none absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-42"
        :style="{ backgroundImage: `url(${TEXTURE_ASSETS.linenBase})` }"
      />
      <div class="pointer-events-none absolute inset-[6px] border-[2px] border-[#e0bc60]/85" />

      <div
        class="relative z-10 mt-6 flex flex-col items-center gap-2 text-center"
        :class="boxStore.selectedOuterColor.id === 'sky-azure' ? 'text-[#3c2d17]' : 'text-[#e5c266]'"
      >
        <div
          class="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-current/40 bg-white/90 p-1 shadow-sm"
        >
          <img :src="logoUrl" alt="Xarı Bülbül" class="h-full w-full rounded-full object-contain" />
        </div>
        <p class="font-script text-[24px] leading-none">Xarı Bülbül</p>
        <p class="text-[6px] tracking-[0.16em] uppercase opacity-85">
          {{ model.trayCols }}×{{ model.trayRows }} · {{ totalCells }} şokolad
        </p>
      </div>

      <span
        class="relative z-10 rounded-[1px] border border-current/70 px-2 py-0.5 text-[7px] tracking-[0.06em]"
        :class="boxStore.selectedOuterColor.id === 'sky-azure' ? 'text-[#3c2d17]' : 'text-[#e5c266]'"
      >
        Made in Azerbaijan
      </span>
    </div>
  </div>
</template>
