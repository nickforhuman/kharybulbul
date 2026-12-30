<script setup lang="ts">
import { AlignCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, Type } from '@lucide/vue'
import { LID_TEXT_COLORS } from '@/config/box.config'
import { useBoxStore } from '@/stores/boxStore'
import type { LidFontFamily, LidTextPosition } from '@/types/box'

const boxStore = useBoxStore()

const fonts: Array<{ id: LidFontFamily; label: string; sampleClass: string }> = [
  { id: 'display', label: 'Klassik Serif', sampleClass: 'font-display font-semibold' },
  { id: 'script', label: 'Əl Yazısı', sampleClass: 'font-script text-xl leading-none' },
  { id: 'sans', label: 'Minimal', sampleClass: 'font-sans uppercase tracking-[0.14em] text-[11px] font-semibold' },
]

const positions: Array<{ id: LidTextPosition; label: string; icon: typeof AlignCenter }> = [
  { id: 'top', label: 'Yuxarı', icon: AlignVerticalJustifyStart },
  { id: 'center', label: 'Mərkəz', icon: AlignCenter },
  { id: 'bottom', label: 'Aşağı', icon: AlignVerticalJustifyEnd },
]
</script>

<template>
  <div class="space-y-6">
    <!-- Optional toggle header -->
    <div
      class="flex items-center justify-between gap-4 rounded-2xl border border-gold/25 bg-white p-4"
    >
      <div class="flex items-center gap-3">
        <div
          class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-soft text-emerald-deep"
        >
          <Type class="h-5 w-5" />
        </div>
        <div>
          <h3 class="text-sm font-semibold text-emerald-deep">
            Qapaq Üzərində Yazı
          </h3>
          <p class="text-[11px] text-ink-muted">
            Tamamilə opsiyonaldır — istəyə bağlı aktiv edin
          </p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        :aria-checked="boxStore.lidText.enabled"
        class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-250"
        :class="
          boxStore.lidText.enabled
            ? 'emerald-luxury-bg border-gold/60'
            : 'border-gold/30 bg-alabaster'
        "
        @click="boxStore.lidText.enabled = !boxStore.lidText.enabled"
      >
        <span
          class="inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-250"
          :class="boxStore.lidText.enabled ? 'translate-x-6' : 'translate-x-1'"
        />
      </button>
    </div>

    <div
      class="space-y-5 transition-opacity duration-250"
      :class="!boxStore.lidText.enabled && 'pointer-events-none opacity-45'"
    >
      <!-- Inputs -->
      <div class="space-y-3.5">
        <div class="space-y-1.5">
          <label class="text-xs font-semibold text-emerald-deep">Əsas Başlıq</label>
          <input
            v-model="boxStore.lidText.title"
            type="text"
            maxlength="36"
            placeholder="Məs: Ad günün mübarək"
            class="w-full rounded-xl border border-gold/25 bg-white px-3.5 py-2.5 text-sm text-emerald-deep placeholder:text-ink-muted/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
          />
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-semibold text-emerald-deep">Üst / Alt Kiçik Yazı</label>
          <input
            v-model="boxStore.lidText.subtitle"
            type="text"
            maxlength="28"
            placeholder="Məs: Xarıbülbül • 2026"
            class="w-full rounded-xl border border-gold/25 bg-white px-3.5 py-2.5 text-sm text-emerald-deep placeholder:text-ink-muted/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
          />
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-semibold text-emerald-deep">Qısa Qeyd (Opsiyonal)</label>
          <textarea
            v-model="boxStore.lidText.dedication"
            rows="2"
            maxlength="80"
            placeholder="Məs: Həmişə üzün gülsün..."
            class="w-full resize-none rounded-xl border border-gold/25 bg-white px-3.5 py-2.5 text-sm text-emerald-deep placeholder:text-ink-muted/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
          />
        </div>
      </div>

      <!-- Font style selector -->
      <div class="space-y-2">
        <span class="text-xs font-semibold text-emerald-deep">Şrift Üslubu</span>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="font in fonts"
            :key="font.id"
            type="button"
            class="flex flex-col items-center gap-1 rounded-xl border px-2 py-3 text-center transition"
            :class="
              boxStore.lidText.fontFamily === font.id
                ? 'border-gold bg-gold-pale/45 text-emerald-deep'
                : 'border-gold/20 bg-white text-ink-muted hover:border-gold/50'
            "
            @click="boxStore.lidText.fontFamily = font.id"
          >
            <span class="text-base text-emerald-deep" :class="font.sampleClass">Aa</span>
            <span class="text-[10px] font-medium">{{ font.label }}</span>
          </button>
        </div>
      </div>

      <!-- Foil / ink color selector -->
      <div class="space-y-2">
        <span class="text-xs font-semibold text-emerald-deep">Yazı Rəngi</span>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="clr in LID_TEXT_COLORS"
            :key="clr.id"
            type="button"
            class="flex items-center gap-2 rounded-xl border px-2.5 py-2 transition"
            :class="
              boxStore.lidText.colorId === clr.id
                ? 'border-gold bg-gold-pale/40 text-emerald-deep'
                : 'border-gold/20 bg-white text-ink-muted hover:border-gold/50'
            "
            @click="boxStore.lidText.colorId = clr.id"
          >
            <span
              class="h-5 w-5 shrink-0 rounded-full border border-black/15 shadow-sm"
              :style="{ background: clr.swatch }"
            />
            <span class="truncate text-[11px] font-medium">{{ clr.name.split(' ')[1] || clr.name }}</span>
          </button>
        </div>
      </div>

      <!-- Vertical placement -->
      <div class="space-y-2">
        <span class="text-xs font-semibold text-emerald-deep">Qapaqda Mövqe</span>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="pos in positions"
            :key="pos.id"
            type="button"
            class="flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition"
            :class="
              boxStore.lidText.position === pos.id
                ? 'emerald-luxury-bg border-gold/50 text-white shadow-sm'
                : 'border-gold/20 bg-white text-ink-muted hover:border-gold/50'
            "
            @click="boxStore.lidText.position = pos.id"
          >
            <component :is="pos.icon" class="h-3.5 w-3.5" />
            <span>{{ pos.label }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
