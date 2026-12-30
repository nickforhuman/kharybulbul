<script setup lang="ts">
import { Check, Disc3, Pause, Play, Volume2, VolumeX } from '@lucide/vue'
import { useAudioStore } from '@/stores/audioStore'
import { useBoxStore } from '@/stores/boxStore'
import type { MusicTrack } from '@/types/box'
import { formatAzn } from '@/utils/formatOrder'

const boxStore = useBoxStore()
const audioStore = useAudioStore()

function isTrackActive(trackId: string): boolean {
  return audioStore.playingTrackId === trackId
}

function isTrackPlaying(trackId: string): boolean {
  return isTrackActive(trackId) && audioStore.isPlaying
}

function onProgressClick(event: MouseEvent, track: MusicTrack) {
  if (!isTrackActive(track.id)) return
  const target = event.currentTarget as HTMLElement
  const rect = target.getBoundingClientRect()
  const percent = ((event.clientX - rect.left) / rect.width) * 100
  audioStore.seekToPercent(percent, track.id)
}

function toggleSelectTrack(track: MusicTrack) {
  if (boxStore.selectedMusicId === track.id) {
    boxStore.selectMusic(null)
  } else {
    boxStore.selectMusic(track.id)
  }
}
</script>

<template>
  <div class="space-y-5">
    <!-- Header & master volume -->
    <div class="rounded-2xl border border-gold/25 bg-white p-4 space-y-3">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="font-display text-lg font-semibold text-emerald-deep">
            Musiqi Kolleksiyası
          </h3>
          <p class="text-[11px] text-ink-muted">
            Qutu açıldıqda səslənəcək musiqini dinləyib seçin (+{{ formatAzn(boxStore.selectedBoxModel.musicModulePrice) }})
          </p>
        </div>

        <button
          type="button"
          class="shrink-0 rounded-full border px-3 py-1 text-[10px] font-semibold transition"
          :class="
            !boxStore.selectedMusicId
              ? 'border-gold bg-gold-pale text-emerald-deep'
              : 'border-gold/25 bg-ivory text-ink-muted hover:text-emerald-deep'
          "
          @click="boxStore.selectMusic(null)"
        >
          Musiqisiz
        </button>
      </div>

      <!-- Shared volume bar -->
      <div class="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          class="text-emerald-deep/75 hover:text-emerald-deep"
          @click="audioStore.setVolume(audioStore.volume > 0 ? 0 : 0.72)"
        >
          <VolumeX v-if="audioStore.volume === 0" class="h-4 w-4" />
          <Volume2 v-else class="h-4 w-4" />
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.02"
          :value="audioStore.volume"
          class="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-alabaster accent-emerald-primary"
          @input="audioStore.setVolume(Number(($event.target as HTMLInputElement).value))"
        />
        <span class="w-8 text-right text-[10px] font-medium text-ink-muted">
          {{ Math.round(audioStore.volume * 100) }}%
        </span>
      </div>
    </div>

    <!-- Track Players List (all tracks loaded from src/assets/musics) -->
    <div class="space-y-2.5">
      <div
        v-for="track in boxStore.musicTracks"
        :key="track.id"
        class="rounded-2xl border bg-white p-3.5 transition-all duration-200"
        :class="
          boxStore.selectedMusicId === track.id
            ? 'border-gold bg-gold-pale/28 shadow-[0_10px_24px_-14px_rgba(184,147,66,0.5)]'
            : 'border-gold/20 hover:border-gold/55'
        "
      >
        <div class="flex items-center gap-3">
          <!-- Play / Pause Button -->
          <button
            type="button"
            class="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all duration-250 hover:scale-105"
            :class="
              isTrackPlaying(track.id)
                ? 'gold-foil-bg text-emerald-deep shadow-gold'
                : 'emerald-luxury-bg text-white shadow-sm'
            "
            :aria-label="isTrackPlaying(track.id) ? 'Dayandır' : 'Səsləndir'"
            @click="audioStore.togglePlay(track)"
          >
            <Pause v-if="isTrackPlaying(track.id)" class="h-4 w-4" />
            <Play v-else class="h-4 w-4 translate-x-[1px]" />
          </button>

          <!-- Track Info -->
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <p class="truncate text-xs font-semibold text-emerald-deep">
                {{ track.title }}
              </p>
              <div v-if="isTrackPlaying(track.id)" class="flex h-3 items-end gap-[2px] shrink-0">
                <span class="eq-bar w-[2px] h-full rounded-full bg-gold-deep" />
                <span class="eq-bar w-[2px] h-full rounded-full bg-gold-deep" />
                <span class="eq-bar w-[2px] h-full rounded-full bg-gold-deep" />
              </div>
            </div>
            <p class="truncate text-[11px] text-ink-muted">{{ track.artist }}</p>
            <span
              class="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-soft px-2 py-0.5 text-[9px] font-semibold tracking-[0.04em] text-emerald-deep uppercase"
            >
              <Disc3 class="h-2.5 w-2.5" />
              {{ track.mood }}
            </span>
          </div>

          <!-- Select for Box Button -->
          <button
            type="button"
            class="inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition"
            :class="
              boxStore.selectedMusicId === track.id
                ? 'emerald-luxury-bg border-gold/50 text-white'
                : 'border-gold/35 bg-ivory text-emerald-deep hover:bg-gold-pale/60'
            "
            @click="toggleSelectTrack(track)"
          >
            <Check v-if="boxStore.selectedMusicId === track.id" class="h-3.5 w-3.5" />
            <span>{{ boxStore.selectedMusicId === track.id ? 'Seçildi' : 'Seç' }}</span>
          </button>
        </div>

        <!-- Inline seekable progress bar -->
        <div v-if="isTrackActive(track.id)" class="mt-3 space-y-1">
          <div
            class="relative h-1.5 w-full cursor-pointer overflow-hidden rounded-full bg-alabaster"
            @click="onProgressClick($event, track)"
          >
            <div
              class="gold-foil-bg h-full rounded-full transition-[width] duration-150"
              :style="{ width: `${audioStore.progressPercent}%` }"
            />
          </div>
          <div class="flex justify-between text-[10px] font-medium text-ink-muted">
            <span>{{ audioStore.formatTime(audioStore.currentTime) }}</span>
            <span>{{ audioStore.formatTime(audioStore.duration) }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
