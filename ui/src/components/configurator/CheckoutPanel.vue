<script setup lang="ts">
import { ref } from 'vue'
import { Check, CheckCircle2, Copy, Download, FileText, RotateCcw } from '@lucide/vue'
import GoldButton from '@/components/common/GoldButton.vue'
import { useBoxStore } from '@/stores/boxStore'
import { formatAzn } from '@/utils/formatOrder'

const boxStore = useBoxStore()

const copied = ref(false)
const submitted = ref(false)
const formError = ref('')

async function copyOrderText() {
  const text = submitted.value && boxStore.savedOrderText
    ? boxStore.savedOrderText
    : boxStore.liveOrderText
  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    setTimeout(() => (copied.value = false), 2200)
  } catch {
    // Fallback for restricted clipboard contexts
    const area = document.createElement('textarea')
    area.value = text
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    document.body.removeChild(area)
    copied.value = true
    setTimeout(() => (copied.value = false), 2200)
  }
}

function downloadOrderTxt() {
  const text = submitted.value && boxStore.savedOrderText
    ? boxStore.savedOrderText
    : boxStore.liveOrderText
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `kharybulbul-sifaris-${boxStore.orderCode}.txt`
  link.click()
  URL.revokeObjectURL(url)
}

function submitOrder() {
  formError.value = ''
  if (!boxStore.customer.fullName.trim() || !boxStore.customer.phone.trim()) {
    formError.value = 'Zəhmət olmasa ad, soyad və əlaqə nömrənizi qeyd edin.'
    return
  }
  boxStore.finalizeOrderText()
  submitted.value = true
}

function createNewOrder() {
  submitted.value = false
  boxStore.resetOrderCode()
}
</script>

<template>
  <div class="space-y-6">
    <!-- Success banner after finalizing order text -->
    <div
      v-if="submitted"
      class="rounded-2xl border border-emerald-primary/30 bg-emerald-soft p-4 space-y-2"
    >
      <div class="flex items-start gap-3">
        <CheckCircle2 class="mt-0.5 h-5 w-5 shrink-0 text-emerald-primary" />
        <div class="space-y-1">
          <h4 class="text-sm font-semibold text-emerald-deep">
            Sifariş mətn şəklində qeyd olundu!
          </h4>
          <p class="text-xs text-emerald-deep/80">
            Sifariş kodu: <span class="font-bold">{{ boxStore.orderCode }}</span>. Aşağıdakı hazır
            mətni kopyalayıb göndərə və ya <code>.txt</code> faylı kimi yükləyə bilərsiniz.
          </p>
        </div>
      </div>
      <div class="pt-1">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-deep hover:underline"
          @click="createNewOrder"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          Redaktəyə qayıt
        </button>
      </div>
    </div>

    <!-- Price summary card -->
    <section class="rounded-2xl border border-gold/25 bg-white p-4 space-y-2.5">
      <h3 class="font-display text-lg font-semibold text-emerald-deep">
        Sifariş İcmalı
      </h3>

      <div class="space-y-1.5 text-xs">
        <div v-if="boxStore.activeReadySet" class="flex justify-between rounded-lg bg-gold-pale/60 px-2.5 py-1.5 text-emerald-deep">
          <span class="font-semibold">Hazır set</span>
          <span class="font-semibold text-gold-deep">{{ boxStore.activeReadySet.name }}</span>
        </div>
        <div class="flex justify-between text-ink-muted">
          <span>
            {{ boxStore.selectedBoxModel.shortName }} ({{ boxStore.totalSlots }} şokoladlıq{{ boxStore.selectedBoxModel.tier === 'luxury' ? ', kartsız' : ', standart' }})
          </span>
          <span class="font-medium text-emerald-deep">{{ formatAzn(boxStore.prices.baseBox) }}</span>
        </div>
        <div v-if="boxStore.prices.colorDelta > 0" class="flex justify-between text-ink-muted">
          <span>Tekstura / Rəng ({{ boxStore.selectedOuterColor.name }})</span>
          <span class="font-medium text-emerald-deep">+{{ formatAzn(boxStore.prices.colorDelta) }}</span>
        </div>
        <div v-if="boxStore.prices.coverDelta > 0" class="flex justify-between text-ink-muted">
          <span>Qapaq dizaynı</span>
          <span class="font-medium text-emerald-deep">+{{ formatAzn(boxStore.prices.coverDelta) }}</span>
        </div>
        <div class="flex justify-between text-ink-muted">
          <span>Şokoladlar ({{ boxStore.filledSlotCount }} əd.)</span>
          <span class="font-medium text-emerald-deep">{{ formatAzn(boxStore.prices.chocolatesTotal) }}</span>
        </div>
        <div v-if="boxStore.prices.musicTotal > 0" class="flex justify-between text-ink-muted">
          <span>Musiqi modulu</span>
          <span class="font-medium text-emerald-deep">+{{ formatAzn(boxStore.prices.musicTotal) }}</span>
        </div>
        <div v-if="boxStore.prices.setDiscount && boxStore.prices.setDiscount > 0" class="flex justify-between text-emerald-primary">
          <span>Hazır set endirimi</span>
          <span class="font-semibold">-{{ formatAzn(boxStore.prices.setDiscount) }}</span>
        </div>
        <div class="flex items-center justify-between border-t border-gold/20 pt-2.5">
          <span class="font-display text-sm font-semibold text-emerald-deep">Yekun Məbləğ</span>
          <span class="font-display text-xl font-bold text-gold-deep">
            {{ formatAzn(boxStore.prices.grandTotal) }}
          </span>
        </div>
      </div>
    </section>

    <!-- Customer Details Form -->
    <form class="space-y-3" @submit.prevent="submitOrder">
      <h4 class="text-xs font-semibold tracking-[0.08em] text-emerald-deep uppercase">
        Müştəri Məlumatları
      </h4>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          v-model="boxStore.customer.fullName"
          type="text"
          placeholder="Ad, Soyad *"
          class="rounded-xl border border-gold/25 bg-white px-3.5 py-2.5 text-sm text-emerald-deep placeholder:text-ink-muted/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
        />
        <input
          v-model="boxStore.customer.phone"
          type="tel"
          placeholder="Telefon (+994...) *"
          class="rounded-xl border border-gold/25 bg-white px-3.5 py-2.5 text-sm text-emerald-deep placeholder:text-ink-muted/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
        />
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          v-model="boxStore.customer.city"
          type="text"
          placeholder="Şəhər"
          class="rounded-xl border border-gold/25 bg-white px-3.5 py-2.5 text-sm text-emerald-deep placeholder:text-ink-muted/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
        />
        <input
          v-model="boxStore.customer.deliveryDate"
          type="date"
          class="rounded-xl border border-gold/25 bg-white px-3.5 py-2.5 text-sm text-emerald-deep focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
        />
      </div>

      <input
        v-model="boxStore.customer.address"
        type="text"
        placeholder="Çatdırılma ünvanı"
        class="w-full rounded-xl border border-gold/25 bg-white px-3.5 py-2.5 text-sm text-emerald-deep placeholder:text-ink-muted/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
      />

      <textarea
        v-model="boxStore.customer.note"
        rows="2"
        placeholder="Əlavə qeydlər (kuryer üçün məlumat və s.)"
        class="w-full resize-none rounded-xl border border-gold/25 bg-white px-3.5 py-2.5 text-sm text-emerald-deep placeholder:text-ink-muted/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/15"
      />

      <p v-if="formError" class="text-xs font-medium text-danger">
        {{ formError }}
      </p>

      <GoldButton type="submit" variant="emerald" size="md" block>
        <FileText class="h-4 w-4" />
        <span>{{ submitted ? 'Mətni Yenidən Qeyd Et' : 'Sifarişi Mətn Kimi Qeyd Et' }}</span>
      </GoldButton>
    </form>

    <!-- Generated Order Text Output -->
    <section class="space-y-2.5 border-t border-gold/18 pt-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-semibold tracking-[0.08em] text-emerald-deep uppercase">
          Hazır Sifariş Mətni
        </span>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-full border border-gold/35 bg-white px-3 py-1 text-[11px] font-medium text-emerald-deep transition hover:bg-gold-pale/50"
            @click="copyOrderText"
          >
            <Check v-if="copied" class="h-3.5 w-3.5 text-emerald-primary" />
            <Copy v-else class="h-3.5 w-3.5 text-gold-deep" />
            <span>{{ copied ? 'Kopyalandı' : 'Kopyala' }}</span>
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-full border border-gold/35 bg-white px-3 py-1 text-[11px] font-medium text-emerald-deep transition hover:bg-gold-pale/50"
            @click="downloadOrderTxt"
          >
            <Download class="h-3.5 w-3.5 text-gold-deep" />
            <span>.txt Yüklə</span>
          </button>
        </div>
      </div>

      <pre
        class="max-h-64 overflow-auto rounded-2xl border border-gold/25 bg-ivory p-4 font-mono text-[11px] leading-relaxed text-emerald-deep whitespace-pre-wrap select-all"
      >{{ submitted && boxStore.savedOrderText ? boxStore.savedOrderText : boxStore.liveOrderText }}</pre>
    </section>
  </div>
</template>
