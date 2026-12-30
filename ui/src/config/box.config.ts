import type { BoxDimensionsConfig, BoxModelOption, CameraPreset, ConfigStepId } from '@/types/box'

/**
 * Default fallback dimensions config kept for backward compatibility.
 * Active box dimensions are resolved dynamically from `boxStore.selectedBoxModel`.
 */
export const BOX_DIMENSIONS: BoxDimensionsConfig = {
  widthPx: 340,
  heightPx: 340,
  depthPx: 74,
  physicalWidthCm: 22,
  physicalHeightCm: 22,
  physicalDepthCm: 9,
  trayCols: 4,
  trayRows: 4,
  baseBoxPrice: 48,
  musicModulePrice: 12,
}

export const TOTAL_SLOTS = BOX_DIMENSIONS.trayCols * BOX_DIMENSIONS.trayRows

/**
 * Automatic pseudo-3D camera zoom & tilt presets for each customization step.
 * Whenever the user switches sections, the 2.5D box glides smoothly to frame
 * the exact region being edited.
 */
export const STEP_CAMERA_PRESETS: Record<ConfigStepId, CameraPreset> = {
  box: {
    viewMode: 'closed',
    scale: 1.0,
    x: 0,
    y: 4,
    rotateX: 12,
    rotateY: -18,
    label: 'Qutu Modeli',
    hint: 'Musiqili qapaq şəkilli və ya standart sürüşən qutu seçib özəlləşdirin',
  },
  color: {
    viewMode: 'closed',
    scale: 1.02,
    x: 0,
    y: 4,
    rotateX: 11,
    rotateY: -17,
    label: 'Xarici Görünüş',
    hint: 'Qutunun tekstura və yan qalınlığını yaxından görmək üçün üzərinə hərəkət edin',
  },
  cover: {
    viewMode: 'closed',
    scale: 1.18,
    x: 0,
    y: 0,
    rotateX: 3,
    rotateY: -4,
    label: 'Qapaq Yaxın Plan',
    hint: 'Qapaq üzərindəki seçilmiş dizayn və ya yüklədiyiniz şəklin real görünüşü',
  },
  text: {
    viewMode: 'closed',
    scale: 1.38,
    x: 0,
    y: 0,
    rotateX: 0,
    rotateY: 0,
    label: 'Yazı Makro Zoom',
    hint: 'Opsiyonal qapaq yazılarının zərli çap və şrift detallarını görün',
  },
  chocolates: {
    viewMode: 'open',
    scale: 1.08,
    x: 0,
    y: 4,
    rotateX: 10,
    rotateY: 0,
    label: 'Şokolad Bölməsi',
    hint: 'İstənilən boş xananı klikləyin və ya seçilmiş şokoladı yerləşdirin',
  },
  music: {
    viewMode: 'open',
    scale: 1.02,
    x: 0,
    y: -6,
    rotateX: 9,
    rotateY: 0,
    label: 'Musiqi Modulu',
    hint: 'Qapaq açıldıqda seçdiyiniz musiqi incə səs modulu ilə səslənir',
  },
  checkout: {
    viewMode: 'closed',
    scale: 0.98,
    x: 0,
    y: 0,
    rotateX: 9,
    rotateY: -14,
    label: 'Yekun İcmal',
    hint: 'Sifariş mətnini yoxlayın, kopyalayın və ya təsdiqləyin',
  },
}

export interface ConfigStepMeta {
  id: ConfigStepId
  label: string
  shortLabel: string
  description: string
}

export const CONFIG_STEPS: ConfigStepMeta[] = [
  {
    id: 'box',
    label: 'Qutu Seçimi',
    shortLabel: 'Qutu',
    description: 'Musiqili qapaq şəkilli və ya standart qutu modelləri arasından seçin',
  },
  {
    id: 'color',
    label: 'Qutu Rəngi',
    shortLabel: 'Rəng',
    description: 'Realistik teksturalı xarici və daxili material seçin',
  },
  {
    id: 'cover',
    label: 'Qapaq Şəkli',
    shortLabel: 'Qapaq',
    description: 'Hazır dizayn seçin və ya öz şəklinizi yükləyin',
  },
  {
    id: 'text',
    label: 'Qapaq Yazısı',
    shortLabel: 'Yazı',
    description: 'İstəyə bağlı zərli yazı, ad və ya qeyd əlavə edin',
  },
  {
    id: 'chocolates',
    label: 'Şokoladlar',
    shortLabel: 'Şokolad',
    description: 'Qutudakı şokolad xanalarını zövqünüzə görə doldurun',
  },
  {
    id: 'music',
    label: 'Musiqi Seçimi',
    shortLabel: 'Musiqi',
    description: 'Qutu açıldıqda səslənəcək musiqini dinləyib seçin',
  },
  {
    id: 'checkout',
    label: 'Sifariş',
    shortLabel: 'Sifariş',
    description: 'Bütün seçimlər mətn şəklində hazırlanır və qeyd olunur',
  },
]

/**
 * Returns only the customization steps supported by the currently selected box model.
 * - Box 1 (musical + cover image): all 7 steps
 * - Standard sliding boxes: skips `cover` and `music`
 */
export function getStepsForBox(box: BoxModelOption): ConfigStepMeta[] {
  return CONFIG_STEPS.filter((step) => {
    if (step.id === 'cover' && !box.supportsCoverImage) return false
    if (step.id === 'music' && !box.supportsMusic) return false
    return true
  }).map((step) => {
    if (step.id === 'chocolates') {
      const count = box.trayCols * box.trayRows
      return {
        ...step,
        description: `${count} ədədlik qutunu zövqünüzə görə doldurun`,
      }
    }
    if (step.id === 'color' && box.tier === 'standard') {
      return {
        ...step,
        description: 'Qutu üzlükləri və qızılı daxili nimçə rəngini seçin',
      }
    }
    return step
  })
}

export const LID_TEXT_COLORS = [
  {
    id: 'gold' as const,
    name: 'Lüks Qızılı',
    swatch: 'linear-gradient(135deg, #9c7726, #e8cf86, #b08833)',
    cssClass: 'text-[#dfb95d] drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]',
    hex: '#d9b55c',
  },
  {
    id: 'ivory' as const,
    name: 'Fildişi Ağ',
    swatch: '#fbf8f1',
    cssClass: 'text-[#fbf8f1] drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]',
    hex: '#fbf8f1',
  },
  {
    id: 'emerald' as const,
    name: 'Lüks Yaşıl',
    swatch: '#0b3328',
    cssClass: 'text-[#0b3328] drop-shadow-[0_1px_0px_rgba(255,255,255,0.45)]',
    hex: '#0b3328',
  },
]
