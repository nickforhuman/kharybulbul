import type { MusicTrack } from '@/types/box'

/**
 * Dynamically discovers every audio file placed in `src/assets/musics/`
 * so adding/removing MP3 files automatically updates the player list.
 */
const musicModules = import.meta.glob('@/assets/musics/*.{mp3,wav,m4a,ogg}', {
  eager: true,
  import: 'default',
}) as Record<string, string>

interface ParsedTrackMeta {
  title: string
  artist: string
  mood: string
}

function parseTrackMetadata(rawFileName: string): ParsedTrackMeta {
  const cleanName = rawFileName
    .replace(/\.(mp3|wav|m4a|ogg)$/i, '')
    .replace(/\s*\(Rəsmi Audio\)\s*/gi, '')
    .replace(/\s*-\s*Slowed\s*\+\s*Reverb\s*/gi, ' (Slowed + Reverb)')
    .trim()

  // Match known Azerbaijani tracks for refined editorial presentation
  if (cleanName.includes('Sarı Gəlin')) {
    return { title: 'Sarı Gəlin', artist: 'Akif İslamzadə', mood: 'Klassik İrs' }
  }
  if (cleanName.includes('Sən Yadıma Düşəndə')) {
    return { title: 'Sən Yadıma Düşəndə', artist: 'Elmira Rəhimova', mood: 'Nostalji' }
  }
  if (cleanName.includes('Vəfadarım Mənim')) {
    return { title: 'Vəfadarım Mənim', artist: 'Elmira Rəhimova', mood: 'Romantik' }
  }
  if (cleanName.includes('Evlerinin Önü Yonca')) {
    return {
      title: 'Evlərinin Önü Yonca',
      artist: 'Nərminə Məmmədova & Sinan Seid',
      mood: 'Sakin & Atmosferik',
    }
  }
  if (cleanName.includes('Söz Olmasaydı')) {
    return { title: 'Söz Olmasaydı', artist: 'Piano Müşayiətində', mood: 'İnstrumental' }
  }
  if (cleanName.includes('Bayatı-Şiraz')) {
    return {
      title: 'Cıdır Düzündə Bayatı-Şiraz',
      artist: 'Xarıbülbül Musiqi Festivalı',
      mood: 'Muğam',
    }
  }
  if (cleanName.includes('Gəl səhərim')) {
    return { title: 'Gəl Səhərim', artist: 'Şövkət Ələkbərova', mood: 'Qızıl Fond' }
  }

  // Fallback parser for any newly added file: "Artist — Title" or "Artist - Title"
  const splitMatch = cleanName.split(/\s+[—–-]\s+/)
  if (splitMatch.length >= 2) {
    return {
      artist: (splitMatch[0] ?? 'Xarıbülbül').trim(),
      title: splitMatch.slice(1).join(' — ').trim(),
      mood: 'Seçilmiş',
    }
  }

  return {
    title: cleanName,
    artist: 'Xarıbülbül Kolleksiyası',
    mood: 'Seçilmiş',
  }
}

export const MUSIC_TRACKS: MusicTrack[] = Object.entries(musicModules)
  .map(([path, url], index) => {
    const filename = path.split('/').pop() ?? `track-${index + 1}.mp3`
    const meta = parseTrackMetadata(filename)
    return {
      id: `track-${index + 1}`,
      title: meta.title,
      artist: meta.artist,
      mood: meta.mood,
      filename,
      audioUrl: url,
    }
  })
  .sort((a, b) => a.title.localeCompare(b.title, 'az'))
