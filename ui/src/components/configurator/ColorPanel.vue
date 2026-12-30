<script setup lang="ts">
import { Check, Layers } from '@lucide/vue'
import { TEXTURE_ASSETS } from '@/data/catalog.demo'
import { useBoxStore } from '@/stores/boxStore'
import { formatAzn } from '@/utils/formatOrder'

const boxStore = useBoxStore()
</script>

<template>
  <div class="space-y-7">
    <!-- Outer box color/texture selector -->
    <section class="space-y-3.5">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-display text-lg font-semibold text-emerald-deep">
            Xarici Qutu Rəngi
          </h3>
          <p class="text-xs text-ink-muted">
            Realistik teksturalı kağız, məxmər və folqa seçimləri
          </p>
        </div>
        <span
          class="inline-flex items-center gap-1 rounded-full bg-gold-pale px-2.5 py-1 text-[10px] font-semibold text-gold-deep"
        >
          <Layers class="h-3 w-3" />
          Admin hazır
        </span>
      </div>

      <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          v-for="color in boxStore.outerColors"
          :key="color.id"
          type="button"
          class="group relative flex items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-200"
          :class="
            boxStore.selectedOuterColorId === color.id
              ? 'border-gold bg-gold-pale/35 shadow-[0_8px_20px_-12px_rgba(184,147,66,0.45)]'
              : 'border-gold/20 bg-white hover:border-gold/55 hover:bg-ivory'
          "
          @click="boxStore.selectOuterColor(color.id)"
        >
          <!-- Realistic textured swatch -->
          <div
            class="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-black/10 shadow-inner"
            :style="
              color.finish === 'foil' && color.textureUrl
                ? { backgroundImage: `url(${color.textureUrl})`, backgroundSize: 'cover' }
                : { backgroundColor: color.hex }
            "
          >
            <div
              v-if="color.finish !== 'foil' && color.finish !== 'satin'"
              class="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-50"
              :style="{ backgroundImage: `url(${TEXTURE_ASSETS.linenBase})` }"
            />
            <div
              v-else-if="color.finish === 'satin'"
              class="absolute inset-0"
              style="background: linear-gradient(135deg, rgba(255,255,255,0.4) 0%, transparent 50%, rgba(0,0,0,0.2) 100%)"
            />
            <div
              v-if="boxStore.selectedOuterColorId === color.id"
              class="absolute inset-0 flex items-center justify-center bg-black/20"
            >
              <span
                class="flex h-6 w-6 items-center justify-center rounded-full bg-white text-emerald-deep shadow-sm"
              >
                <Check class="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-semibold text-emerald-deep">
              {{ color.name }}
            </p>
            <p class="truncate text-[11px] text-ink-muted">
              {{ color.subtitle }}
            </p>
            <p class="mt-0.5 text-[10px] font-semibold text-gold-deep">
              {{ color.priceDelta > 0 ? `+${formatAzn(color.priceDelta)}` : 'Daxildir' }}
            </p>
          </div>
        </button>
      </div>
    </section>

    <!-- Interior velvet/lining color selector -->
    <section class="space-y-3 border-t border-gold/18 pt-6">
      <div>
        <h3 class="font-display text-base font-semibold text-emerald-deep">
          Daxili Astar &amp; Məxmər Rəngi
        </h3>
        <p class="text-xs text-ink-muted">
          Rəng seçdikdə qutu avtomatik açılaraq daxili görünüşü göstərir
        </p>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <button
          v-for="inner in boxStore.innerColors"
          :key="inner.id"
          type="button"
          class="flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all"
          :class="
            boxStore.selectedInnerColorId === inner.id
              ? 'border-gold bg-emerald-soft/60'
              : 'border-gold/20 bg-white hover:border-gold/50'
          "
          @click="boxStore.selectInnerColor(inner.id)"
        >
          <span
            class="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-black/10"
            :style="
              inner.finish === 'foil' && inner.textureUrl
                ? { backgroundImage: `url(${inner.textureUrl})`, backgroundSize: 'cover' }
                : { backgroundColor: inner.hex }
            "
          >
            <span
              v-if="inner.finish !== 'foil'"
              class="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-50"
              :style="{ backgroundImage: `url(${TEXTURE_ASSETS.linenBase})` }"
            />
          </span>
          <div class="min-w-0">
            <p class="truncate text-xs font-semibold text-emerald-deep">{{ inner.name }}</p>
            <p class="truncate text-[10px] text-ink-muted">{{ inner.subtitle }}</p>
          </div>
        </button>
      </div>
    </section>
  </div>
</template>
