<script setup lang="ts">
import { Pause, Play, Volume2, X } from '@lucide/vue'
import { useAudioStore } from '@/stores/audioStore'

const audioStore = useAudioStore()
</script>

<template>
  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="opacity-0 -translate-y-2"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition duration-200 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 -translate-y-2"
  >
    <div
      v-if="audioStore.currentTrack"
      class="flex items-center gap-2.5 rounded-full border border-gold/30 bg-white/90 px-3 py-1.5 shadow-sm backdrop-blur-md"
    >
      <button
        type="button"
        class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full emerald-luxury-bg text-white transition hover:scale-105"
        :aria-label="audioStore.isPlaying ? 'Dayandır' : 'Səsləndir'"
        @click="audioStore.togglePlay(audioStore.currentTrack)"
      >
        <Pause v-if="audioStore.isPlaying" class="h-3.5 w-3.5" />
        <Play v-else class="h-3.5 w-3.5 translate-x-[1px]" />
      </button>

      <div class="hidden max-w-[140px] min-w-0 sm:block">
        <p class="truncate text-[11px] font-semibold text-emerald-deep leading-tight">
          {{ audioStore.currentTrack.title }}
        </p>
        <p class="truncate text-[10px] text-ink-muted leading-tight">
          {{ audioStore.currentTrack.artist }}
        </p>
      </div>

      <div v-if="audioStore.isPlaying" class="flex h-3.5 items-end gap-[2px] px-0.5">
        <span class="eq-bar w-[2px] h-full rounded-full bg-gold" />
        <span class="eq-bar w-[2px] h-full rounded-full bg-gold" />
        <span class="eq-bar w-[2px] h-full rounded-full bg-gold" />
      </div>
      <Volume2 v-else class="h-3.5 w-3.5 text-gold-deep" />

      <button
        type="button"
        class="rounded-full p-1 text-ink-muted transition hover:bg-alabaster hover:text-emerald-deep"
        aria-label="Musiqini bağla"
        @click="audioStore.stop()"
      >
        <X class="h-3 w-3" />
      </button>
    </div>
  </Transition>
</template>
