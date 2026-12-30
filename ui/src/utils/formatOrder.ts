import { LID_TEXT_COLORS } from '@/config/box.config'
import type {
  BoxColorOption,
  BoxModelOption,
  ChocolateOption,
  CustomerDetails,
  LidCoverOption,
  LidTextConfig,
  MusicTrack,
} from '@/types/box'

export function formatAzn(amount: number): string {
  return `${amount.toFixed(2)} AZN`
}

export interface OrderSummaryInput {
  orderCode: string
  createdAt: Date
  boxModel: BoxModelOption
  readySetName?: string | null
  outerColor: BoxColorOption
  innerColor: BoxColorOption
  lidCover: LidCoverOption | null
  customCoverName: string | null
  lidText: LidTextConfig
  chocolateCounts: Array<{ chocolate: ChocolateOption; quantity: number }>
  filledCount: number
  totalSlots: number
  selectedMusic: MusicTrack | null
  customer: CustomerDetails
  prices: {
    baseBox: number
    colorDelta: number
    coverDelta: number
    chocolatesTotal: number
    musicTotal: number
    setDiscount?: number
    grandTotal: number
  }
}

/**
 * Formats the complete customized gift box order as clean, structured Azerbaijani text
 * ready for copying, WhatsApp/Telegram sending, downloading as `.txt`, or saving in admin notes.
 */
export function buildOrderText(input: OrderSummaryInput): string {
  const dateStr = input.createdAt.toLocaleString('az-AZ', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const fontLabels: Record<LidTextConfig['fontFamily'], string> = {
    display: 'Klassik Serif',
    script: 'Zərif Əl Yazısı',
    sans: 'Minimal Modern',
  }

  const posLabels: Record<LidTextConfig['position'], string> = {
    top: 'Yuxarı hissə',
    center: 'Mərkəz',
    bottom: 'Aşağı hissə',
  }

  const textColorLabel =
    LID_TEXT_COLORS.find((c) => c.id === input.lidText.colorId)?.name ?? input.lidText.colorId

  const boxTypeTag =
    input.boxModel.tier === 'luxury'
      ? 'Musiqili & Qapaq Şəkilli, kartsız'
      : 'Standart sürüşən qutu'

  const lines: string[] = [
    '══════════════════════════════════════',
    '        XARIBÜLBÜL — SİFARİŞ QEYDİ    ',
    '══════════════════════════════════════',
    `Sifariş kodu: ${input.orderCode}`,
    `Tarix: ${dateStr}`,
    ...(input.readySetName ? [`Hazır set: ${input.readySetName}`] : []),
    `Qutu modeli: ${input.boxModel.name} (${boxTypeTag})`,
    `Qutu ölçüsü: ${input.boxModel.physicalWidthCm} × ${input.boxModel.physicalHeightCm} × ${input.boxModel.physicalDepthCm} sm (${input.totalSlots} şokoladlıq)`,
    '',
    '── QUTU DİZAYNI ──────────────────────',
    `Xarici rəng/tekstura: ${input.outerColor.name} (${input.outerColor.hex})`,
    `Daxili astar/nimçə rəngi: ${input.innerColor.name} (${input.innerColor.hex})`,
  ]

  if (input.boxModel.supportsCoverImage) {
    lines.push(
      input.customCoverName
        ? `Qapaq şəkli: Müştəri şəkli yüklənib ("${input.customCoverName}")`
        : `Qapaq dizaynı: ${input.lidCover ? input.lidCover.name : 'Tək rəng tekstura (şəkilsiz)'}`,
    )
  } else {
    lines.push('Qapaq dizaynı: Standart Xarı Bülbül zərli üz qabığı')
  }

  lines.push('', '── QAPAQA YAZI (OPSİYONAL) ───────────')

  if (
    input.lidText.enabled &&
    (input.lidText.title.trim() || input.lidText.subtitle.trim() || input.lidText.dedication.trim())
  ) {
    lines.push('Yazı statusu: Aktiv')
    if (input.lidText.title.trim()) lines.push(`Başlıq: ${input.lidText.title.trim()}`)
    if (input.lidText.subtitle.trim()) lines.push(`Alt yazı: ${input.lidText.subtitle.trim()}`)
    if (input.lidText.dedication.trim()) lines.push(`Qeyd: ${input.lidText.dedication.trim()}`)
    lines.push(`Şrift: ${fontLabels[input.lidText.fontFamily]}`)
    lines.push(`Yazı rəngi: ${textColorLabel}`)
    lines.push(`Mövqe: ${posLabels[input.lidText.position]}`)
  } else {
    lines.push('Yazı statusu: Yoxdur (qapaq yazısız)')
  }

  lines.push('', `── ŞOKOLADLAR (${input.filledCount}/${input.totalSlots}) ────────────────────`)
  if (input.chocolateCounts.length === 0) {
    lines.push('Şokolad seçilməyib.')
  } else {
    for (const item of input.chocolateCounts) {
      const subtotal = formatAzn(item.chocolate.price * item.quantity)
      lines.push(
        `• ${item.chocolate.name} × ${item.quantity} əd. (${formatAzn(item.chocolate.price)}) = ${subtotal}`,
      )
    }
  }

  if (input.boxModel.supportsMusic) {
    lines.push('', '── MUSİQİ MODULU ─────────────────────')
    if (input.selectedMusic) {
      lines.push(`Seçilmiş musiqi: ${input.selectedMusic.title} — ${input.selectedMusic.artist}`)
      lines.push(`Fayl: ${input.selectedMusic.filename}`)
    } else {
      lines.push('Musiqi seçilməyib (musiqisiz)')
    }
  } else {
    lines.push('', '── MUSİQİ MODULU ─────────────────────')
    lines.push('Standart qutuda musiqi modulu mövcud deyil')
  }

  lines.push('', '── MÜŞTƏRİ MƏLUMATLARI ───────────────')
  lines.push(`Ad, Soyad: ${input.customer.fullName.trim() || 'Qeyd olunmayıb'}`)
  lines.push(`Əlaqə nömrəsi: ${input.customer.phone.trim() || 'Qeyd olunmayıb'}`)
  lines.push(
    `Şəhər / Ünvan: ${[input.customer.city.trim(), input.customer.address.trim()].filter(Boolean).join(', ') || 'Qeyd olunmayıb'}`,
  )
  if (input.customer.deliveryDate) {
    lines.push(`Təslim tarixi: ${input.customer.deliveryDate}`)
  }
  if (input.customer.note.trim()) {
    lines.push(`Əlavə qeyd: ${input.customer.note.trim()}`)
  }

  lines.push('', '── QİYMƏT HESABATI ───────────────────')
  lines.push(`Qutu (${input.boxModel.shortName}): ${formatAzn(input.prices.baseBox)}`)
  if (input.prices.colorDelta > 0) {
    lines.push(`Premium tekstura/rəng: +${formatAzn(input.prices.colorDelta)}`)
  }
  if (input.prices.coverDelta > 0) {
    lines.push(`Qapaq dizaynı: +${formatAzn(input.prices.coverDelta)}`)
  }
  lines.push(`Şokoladlar: ${formatAzn(input.prices.chocolatesTotal)}`)
  if (input.prices.musicTotal > 0) {
    lines.push(`Musiqi modulu: ${formatAzn(input.prices.musicTotal)}`)
  }
  if (input.prices.setDiscount && input.prices.setDiscount > 0) {
    lines.push(`Hazır set endirimi: -${formatAzn(input.prices.setDiscount)}`)
  } else if (input.prices.setDiscount && input.prices.setDiscount < 0) {
    lines.push(`Hazır set fərqi: +${formatAzn(Math.abs(input.prices.setDiscount))}`)
  }
  lines.push('--------------------------------------')
  lines.push(`YEKUN MƏBLƏĞ: ${formatAzn(input.prices.grandTotal)}`)
  lines.push('══════════════════════════════════════')

  return lines.join('\n')
}
