<script setup lang="ts">
import logoUrl from '@/assets/images/logo.jpg'

withDefaults(
  defineProps<{
    size?: 'sm' | 'md' | 'xl'
    showText?: boolean
    stacked?: boolean
  }>(),
  {
    size: 'md',
    showText: true,
    stacked: false,
  },
)
</script>

<template>
  <div
    class="inline-flex items-center select-none"
    :class="stacked ? 'flex-col gap-4 text-center' : 'flex-row gap-3'"
  >
    <div
      class="relative flex items-center justify-center overflow-hidden rounded-full border border-gold/40 bg-white shadow-[0_14px_40px_-14px_rgba(11,51,40,0.22)]"
      :class="[
        size === 'sm' && 'h-10 w-10 p-1',
        size === 'md' && 'h-12 w-12 p-1.5',
        size === 'xl' && 'h-36 w-36 p-3 sm:h-44 sm:w-44 md:h-48 md:w-48',
      ]"
    >
      <div
        v-if="size === 'xl'"
        class="pointer-events-none absolute inset-1.5 rounded-full border border-gold/25"
      />
      <img
        :src="logoUrl"
        alt="Xarıbülbül logo"
        class="h-full w-full rounded-full object-contain"
      />
    </div>

    <div v-if="showText" :class="stacked ? 'space-y-1' : 'leading-tight'">
      <div
        class="font-display font-semibold tracking-[0.16em] uppercase"
        :class="[
          size === 'sm' && 'text-sm text-emerald-deep',
          size === 'md' && 'text-base text-emerald-deep',
          size === 'xl' && 'text-2xl sm:text-3xl md:text-4xl gold-text-gradient',
        ]"
      >
        Xarıbülbül
      </div>
      <div
        v-if="!stacked"
        class="text-[10px] font-medium tracking-[0.22em] text-gold-deep uppercase"
      >
        Atelye &amp; Şokolad
      </div>
    </div>
  </div>
</template>
