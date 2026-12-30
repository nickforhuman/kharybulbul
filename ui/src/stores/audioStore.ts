import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { MUSIC_TRACKS } from '@/data/music.catalog'
import type { MusicTrack } from '@/types/box'

/**
 * Shared audio playback engine so music can be previewed cleanly across cards
 * and continues smoothly while exploring the box configurator.
 */
export const useAudioStore = defineStore('audio', () => {
  const audio = new Audio()
  audio.preload = 'metadata'

  const tracks = ref<MusicTrack[]>(MUSIC_TRACKS)
  const playingTrackId = ref<string | null>(null)
  const isPlaying = ref(false)
  const currentTime = ref(0)
  const duration = ref(0)
  const volume = ref(0.72)
  const durationsById = ref<Record<string, number>>({})

  audio.volume = volume.value

  audio.addEventListener('timeupdate', () => {
    currentTime.value = audio.currentTime
  })

  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration)) {
      duration.value = audio.duration
      if (playingTrackId.value) {
        durationsById.value[playingTrackId.value] = audio.duration
      }
    }
  })

  audio.addEventListener('play', () => {
    isPlaying.value = true
  })

  audio.addEventListener('pause', () => {
    isPlaying.value = false
  })

  audio.addEventListener('ended', () => {
    isPlaying.value = false
    currentTime.value = 0
  })

  const currentTrack = computed<MusicTrack | null>(() => {
    if (!playingTrackId.value) return null
    return tracks.value.find((t) => t.id === playingTrackId.value) ?? null
  })

  const progressPercent = computed(() => {
    if (!duration.value || duration.value <= 0) return 0
    return Math.min(100, Math.max(0, (currentTime.value / duration.value) * 100))
  })

  function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  async function togglePlay(track: MusicTrack) {
    if (playingTrackId.value === track.id) {
      if (audio.paused) {
        try {
          await audio.play()
        } catch {
          // Ignore browser autoplay rejection
        }
      } else {
        audio.pause()
      }
      return
    }

    playingTrackId.value = track.id
    currentTime.value = 0
    duration.value = durationsById.value[track.id] ?? 0
    audio.src = track.audioUrl
    audio.currentTime = 0
    try {
      await audio.play()
    } catch {
      isPlaying.value = false
    }
  }

  function seekToPercent(percent: number, trackId?: string) {
    if (trackId && trackId !== playingTrackId.value) return
    if (!Number.isFinite(duration.value) || duration.value <= 0) return
    const clamped = Math.min(100, Math.max(0, percent))
    const target = (clamped / 100) * duration.value
    audio.currentTime = target
    currentTime.value = target
  }

  function setVolume(next: number) {
    const clamped = Math.min(1, Math.max(0, next))
    volume.value = clamped
    audio.volume = clamped
  }

  function stop() {
    audio.pause()
    audio.currentTime = 0
    isPlaying.value = false
    currentTime.value = 0
  }

  return {
    tracks,
    playingTrackId,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    durationsById,
    progressPercent,
    formatTime,
    togglePlay,
    seekToPercent,
    setVolume,
    stop,
  }
})
