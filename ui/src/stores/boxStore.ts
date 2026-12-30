import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { getStepsForBox, STEP_CAMERA_PRESETS } from '@/config/box.config'
import {
  BOX_COLORS_DEMO,
  BOX_MODELS_DEMO,
  CHOCOLATES_DEMO,
  INNER_COLORS_DEMO,
  LID_COVERS_DEMO,
  READY_BOX_SETS_DEMO,
} from '@/data/catalog.demo'
import { MUSIC_TRACKS } from '@/data/music.catalog'
import {
  clearPersistedChocolatesCatalog,
  loadChocolatesCatalog,
  saveChocolatesCatalog,
} from '@/services/chocolateCatalog'
import {
  clearPersistedReadySetsCatalog,
  loadReadySetsCatalog,
  saveReadySetsCatalog,
} from '@/services/readySetsCatalog'
import { buildOrderText } from '@/utils/formatOrder'
import type {
  BoxColorOption,
  BoxModelOption,
  BoxViewMode,
  ChocolateOption,
  ConfigStepId,
  CustomerDetails,
  LidCoverOption,
  LidTextConfig,
  MusicTrack,
  ReadyBoxSet,
} from '@/types/box'

function generateOrderCode(): string {
  const rand = Math.floor(100000 + Math.random() * 900000)
  return `XB-${rand}`
}

function buildAssortedSlots(count: number, pool: ChocolateOption[] = CHOCOLATES_DEMO): Array<string | null> {
  const ids = pool.filter((c) => c.isActive !== false).map((c) => c.id)
  if (ids.length === 0) return Array.from({ length: count }, () => null)
  return Array.from({ length: count }, (_, idx) => ids[idx % ids.length] ?? null)
}

export const useBoxStore = defineStore('box', () => {
  // Catalogs (chocolates are hydrated from Admin Panel persistence when available)
  const boxModels = ref<BoxModelOption[]>(BOX_MODELS_DEMO)
  const outerColors = ref<BoxColorOption[]>(BOX_COLORS_DEMO)
  const innerColors = ref<BoxColorOption[]>(INNER_COLORS_DEMO)
  const lidCovers = ref<LidCoverOption[]>(LID_COVERS_DEMO)
  const chocolates = ref<ChocolateOption[]>(CHOCOLATES_DEMO.map((c) => ({ ...c })))
  const chocolatesHydrated = ref(false)
  const readyBoxSets = ref<ReadyBoxSet[]>(
    READY_BOX_SETS_DEMO.map((s) => ({
      ...s,
      chocolateIds: [...s.chocolateIds],
      lidText: s.lidText ? { ...s.lidText } : undefined,
    })),
  )
  const readyBoxSetsHydrated = ref(false)
  const activeReadySetId = ref<string | null>(null)
  const musicTracks = ref<MusicTrack[]>(MUSIC_TRACKS)

  const activeChocolates = computed(() =>
    chocolates.value.filter((c) => c.isActive !== false),
  )

  const activeReadyBoxSets = computed(() =>
    readyBoxSets.value.filter((s) => s.isActive !== false),
  )

  const activeReadySet = computed<ReadyBoxSet | null>(() => {
    if (!activeReadySetId.value) return null
    return readyBoxSets.value.find((s) => s.id === activeReadySetId.value) ?? null
  })

  // Selected box model (defaults to Box 1: Musical + Lid Image Hinged Chest, NO card slot)
  const selectedBoxModelId = ref<string>(BOX_MODELS_DEMO[0]?.id ?? 'musical-chest')

  const selectedBoxModel = computed<BoxModelOption>(
    () =>
      boxModels.value.find((m) => m.id === selectedBoxModelId.value) ??
      boxModels.value[0]!,
  )

  const totalSlots = computed(
    () => selectedBoxModel.value.trayCols * selectedBoxModel.value.trayRows,
  )

  const availableSteps = computed(() => getStepsForBox(selectedBoxModel.value))

  // Active configurator step & 2.5D camera view override
  const activeStep = ref<ConfigStepId>('box')
  const manualViewOverride = ref<BoxViewMode | null>(null)
  const zoomBoost = ref(0)

  // Selected box appearance (initialized from Box 1 defaults)
  const selectedOuterColorId = ref<string>(
    BOX_MODELS_DEMO[0]?.defaultOuterColorId ?? BOX_COLORS_DEMO[0]!.id,
  )
  const selectedInnerColorId = ref<string>(
    BOX_MODELS_DEMO[0]?.defaultInnerColorId ?? INNER_COLORS_DEMO[0]!.id,
  )

  // Lid cover: either an admin preset or a customer-uploaded image (only for boxes supporting cover images)
  const selectedCoverId = ref<string>(
    BOX_MODELS_DEMO[0]?.defaultCoverId ?? LID_COVERS_DEMO[0]?.id ?? 'cover-kharybulbul',
  )
  const customCoverUrl = ref<string | null>(null)
  const customCoverName = ref<string | null>(null)
  const coverImageOpacity = ref<number>(100)
  const coverImageFit = ref<'cover' | 'contain'>('cover')

  // Optional lid text configuration
  const lidText = ref<LidTextConfig>({
    enabled: false,
    title: 'Sevgi ilə',
    subtitle: 'Xarıbülbül',
    dedication: '',
    fontFamily: 'display',
    colorId: 'gold',
    position: 'center',
  })

  // Chocolate slot grid (resized dynamically when switching box models)
  const slotChocolateIds = ref<Array<string | null>>(
    buildAssortedSlots(
      (BOX_MODELS_DEMO[0]?.trayCols ?? 4) * (BOX_MODELS_DEMO[0]?.trayRows ?? 4),
    ),
  )
  const activeChocolateBrushId = ref<string>(CHOCOLATES_DEMO[0]?.id ?? '')
  const selectedSlotIndex = ref<number | null>(null)

  // Selected music track embedded in the gift box (used when box supportsMusic is true)
  const selectedMusicId = ref<string | null>(MUSIC_TRACKS[0]?.id ?? null)

  // Checkout customer form & saved order text
  const customer = ref<CustomerDetails>({
    fullName: '',
    phone: '',
    city: 'Bakı',
    address: '',
    deliveryDate: '',
    note: '',
  })

  const orderCode = ref<string>(generateOrderCode())
  const orderSubmittedAt = ref<Date | null>(null)
  const savedOrderText = ref<string>('')

  // Computed active selections
  const selectedOuterColor = computed<BoxColorOption>(
    () =>
      outerColors.value.find((c) => c.id === selectedOuterColorId.value) ??
      outerColors.value[0]!,
  )

  const selectedInnerColor = computed<BoxColorOption>(
    () =>
      innerColors.value.find((c) => c.id === selectedInnerColorId.value) ??
      innerColors.value[0]!,
  )

  const selectedCover = computed<LidCoverOption | null>(() => {
    if (!selectedBoxModel.value.supportsCoverImage) return null
    if (customCoverUrl.value) return null
    return lidCovers.value.find((c) => c.id === selectedCoverId.value) ?? null
  })

  const activeCoverImageUrl = computed<string | null>(() => {
    if (!selectedBoxModel.value.supportsCoverImage) return null
    if (customCoverUrl.value) return customCoverUrl.value
    return selectedCover.value?.imageUrl ?? null
  })

  const selectedMusic = computed<MusicTrack | null>(() => {
    if (!selectedBoxModel.value.supportsMusic || !selectedMusicId.value) return null
    return musicTracks.value.find((m) => m.id === selectedMusicId.value) ?? null
  })

  const activeChocolateBrush = computed<ChocolateOption | null>(
    () => chocolates.value.find((c) => c.id === activeChocolateBrushId.value) ?? null,
  )

  const cameraPreset = computed(() => {
    const base = STEP_CAMERA_PRESETS[activeStep.value]
    return {
      ...base,
      viewMode: manualViewOverride.value ?? base.viewMode,
      scale: Math.max(0.75, Math.min(1.85, base.scale + zoomBoost.value)),
    }
  })

  const filledSlotCount = computed(
    () => slotChocolateIds.value.filter((id) => Boolean(id)).length,
  )

  const chocolateCounts = computed(() => {
    const map = new Map<string, number>()
    for (const id of slotChocolateIds.value) {
      if (!id) continue
      map.set(id, (map.get(id) ?? 0) + 1)
    }
    const result: Array<{ chocolate: ChocolateOption; quantity: number }> = []
    for (const [id, quantity] of map.entries()) {
      const ch = chocolates.value.find((c) => c.id === id)
      if (ch) result.push({ chocolate: ch, quantity })
    }
    return result
  })

  const prices = computed(() => {
    const box = selectedBoxModel.value
    const baseBox = box.baseBoxPrice
    const colorDelta = selectedOuterColor.value.priceDelta
    const coverDelta = box.supportsCoverImage
      ? customCoverUrl.value
        ? 6
        : (selectedCover.value?.priceDelta ?? 0)
      : 0
    const chocolatesTotal = chocolateCounts.value.reduce(
      (sum, item) => sum + item.chocolate.price * item.quantity,
      0,
    )
    const musicTotal = box.supportsMusic && selectedMusic.value ? box.musicModulePrice : 0
    const computedTotal = baseBox + colorDelta + coverDelta + chocolatesTotal + musicTotal
    const readySet = activeReadySet.value
    const setDiscount = readySet ? Number((computedTotal - readySet.price).toFixed(2)) : 0
    const grandTotal = readySet ? readySet.price : computedTotal
    return { baseBox, colorDelta, coverDelta, chocolatesTotal, musicTotal, setDiscount, grandTotal }
  })

  const liveOrderText = computed(() =>
    buildOrderText({
      orderCode: orderCode.value,
      createdAt: orderSubmittedAt.value ?? new Date(),
      boxModel: selectedBoxModel.value,
      readySetName: activeReadySet.value?.name ?? null,
      outerColor: selectedOuterColor.value,
      innerColor: selectedInnerColor.value,
      lidCover: selectedCover.value,
      customCoverName: selectedBoxModel.value.supportsCoverImage
        ? customCoverName.value
        : null,
      lidText: lidText.value,
      chocolateCounts: chocolateCounts.value,
      filledCount: filledSlotCount.value,
      totalSlots: totalSlots.value,
      selectedMusic: selectedMusic.value,
      customer: customer.value,
      prices: prices.value,
    }),
  )

  // Actions
  function selectBoxModel(modelId: string) {
    const model = boxModels.value.find((m) => m.id === modelId)
    if (!model) return

    activeReadySetId.value = null
    const previousId = selectedBoxModelId.value
    selectedBoxModelId.value = model.id

    // Apply this box model's authentic default colors whenever switching models
    if (previousId !== model.id) {
      selectedOuterColorId.value = model.defaultOuterColorId
      selectedInnerColorId.value = model.defaultInnerColorId
      lidText.value.colorId = model.defaultOuterColorId === 'sky-azure' ? 'emerald' : 'gold'
      if (model.supportsCoverImage && model.defaultCoverId && !customCoverUrl.value) {
        selectedCoverId.value = model.defaultCoverId
      }
    }

    // Smartly resize chocolate slot array while preserving existing picks
    const nextTotal = model.trayCols * model.trayRows
    const prevSlots = slotChocolateIds.value
    const fallbackIds = activeChocolates.value.map((c) => c.id)
    slotChocolateIds.value = Array.from({ length: nextTotal }, (_, idx) => {
      if (idx < prevSlots.length) return prevSlots[idx] ?? null
      return fallbackIds.length > 0 ? (fallbackIds[idx % fallbackIds.length] ?? null) : null
    })
    selectedSlotIndex.value = null

    // If active step is unsupported on the newly chosen box, move cleanly to a valid step
    const allowed = getStepsForBox(model)
    if (!allowed.some((s) => s.id === activeStep.value)) {
      activeStep.value = 'box'
    }

    manualViewOverride.value = 'closed'
    zoomBoost.value = 0
  }

  function setStep(step: ConfigStepId) {
    const allowed = availableSteps.value
    if (!allowed.some((s) => s.id === step)) return
    activeStep.value = step
    // Clear manual view override so auto-zoom focuses cleanly on the new part
    manualViewOverride.value = null
    zoomBoost.value = 0
  }

  function setManualView(mode: BoxViewMode | null) {
    manualViewOverride.value = mode
  }

  function adjustZoom(delta: number) {
    zoomBoost.value = Math.max(-0.35, Math.min(0.45, zoomBoost.value + delta))
  }

  function resetCamera() {
    manualViewOverride.value = null
    zoomBoost.value = 0
  }

  function selectOuterColor(id: string) {
    activeReadySetId.value = null
    selectedOuterColorId.value = id
    manualViewOverride.value = 'closed'
  }

  function selectInnerColor(id: string) {
    activeReadySetId.value = null
    selectedInnerColorId.value = id
    manualViewOverride.value = 'open'
  }

  function selectPresetCover(id: string) {
    activeReadySetId.value = null
    customCoverUrl.value = null
    customCoverName.value = null
    selectedCoverId.value = id
    const preset = lidCovers.value.find((c) => c.id === id)
    if (preset) {
      lidText.value.colorId = preset.tone === 'light' ? 'emerald' : 'gold'
    }
    manualViewOverride.value = 'closed'
  }

  function uploadCustomCover(file: File) {
    activeReadySetId.value = null
    if (customCoverUrl.value?.startsWith('blob:')) {
      URL.revokeObjectURL(customCoverUrl.value)
    }
    customCoverUrl.value = URL.createObjectURL(file)
    customCoverName.value = file.name
    manualViewOverride.value = 'closed'
  }

  function clearCustomCover() {
    activeReadySetId.value = null
    if (customCoverUrl.value?.startsWith('blob:')) {
      URL.revokeObjectURL(customCoverUrl.value)
    }
    customCoverUrl.value = null
    customCoverName.value = null
  }

  function getChocolateBySlot(index: number): ChocolateOption | null {
    const id = slotChocolateIds.value[index]
    if (!id) return null
    return chocolates.value.find((c) => c.id === id) ?? null
  }

  function assignChocolateToSlot(index: number, chocolateId?: string | null) {
    if (index < 0 || index >= totalSlots.value) return
    activeReadySetId.value = null
    const nextId = chocolateId === undefined ? activeChocolateBrushId.value : chocolateId
    slotChocolateIds.value[index] = nextId || null
    selectedSlotIndex.value = index
  }

  function addChocolateToNextEmptySlot(chocolateId: string) {
    activeReadySetId.value = null
    activeChocolateBrushId.value = chocolateId
    const emptyIdx = slotChocolateIds.value.findIndex((id) => !id)
    if (emptyIdx !== -1) {
      slotChocolateIds.value[emptyIdx] = chocolateId
      selectedSlotIndex.value = emptyIdx
      return true
    }
    if (selectedSlotIndex.value !== null) {
      slotChocolateIds.value[selectedSlotIndex.value] = chocolateId
      return true
    }
    return false
  }

  function fillAllWithChocolate(chocolateId: string) {
    activeReadySetId.value = null
    activeChocolateBrushId.value = chocolateId
    slotChocolateIds.value = Array.from({ length: totalSlots.value }, () => chocolateId)
  }

  function autoAssortChocolates() {
    activeReadySetId.value = null
    slotChocolateIds.value = buildAssortedSlots(totalSlots.value, activeChocolates.value)
  }

  function clearAllSlots() {
    activeReadySetId.value = null
    slotChocolateIds.value = Array.from({ length: totalSlots.value }, () => null)
    selectedSlotIndex.value = null
  }

  // ── Admin Panel Chocolate CRUD (persisted in IndexedDB) ────────────────────
  function reconcileSlotsAndBrushAfterCatalogChange() {
    const activeIds = new Set(activeChocolates.value.map((c) => c.id))
    const allIds = new Set(chocolates.value.map((c) => c.id))

    // Remove deleted chocolate references from current tray slots
    slotChocolateIds.value = slotChocolateIds.value.map((id) =>
      id && allIds.has(id) ? id : null,
    )

    if (!activeIds.has(activeChocolateBrushId.value)) {
      activeChocolateBrushId.value = activeChocolates.value[0]?.id ?? ''
    }
  }

  async function hydrateChocolates() {
    if (chocolatesHydrated.value) return
    chocolatesHydrated.value = true
    const stored = await loadChocolatesCatalog()
    if (stored && stored.length > 0) {
      chocolates.value = stored
      reconcileSlotsAndBrushAfterCatalogChange()
    }
  }

  async function addChocolate(item: ChocolateOption) {
    chocolates.value = [
      { ...item, createdAt: item.createdAt ?? new Date().toISOString() },
      ...chocolates.value,
    ]
    if (item.isActive !== false && !activeChocolateBrushId.value) {
      activeChocolateBrushId.value = item.id
    }
    await saveChocolatesCatalog(chocolates.value)
  }

  async function updateChocolate(id: string, patch: Partial<ChocolateOption>) {
    chocolates.value = chocolates.value.map((c) =>
      c.id === id ? { ...c, ...patch, id: c.id } : c,
    )
    reconcileSlotsAndBrushAfterCatalogChange()
    await saveChocolatesCatalog(chocolates.value)
  }

  async function deleteChocolate(id: string) {
    chocolates.value = chocolates.value.filter((c) => c.id !== id)
    reconcileSlotsAndBrushAfterCatalogChange()
    await saveChocolatesCatalog(chocolates.value)
  }

  async function toggleChocolateActive(id: string) {
    const target = chocolates.value.find((c) => c.id === id)
    if (!target) return
    await updateChocolate(id, { isActive: target.isActive === false ? true : false })
  }

  async function resetChocolatesToDemo() {
    chocolates.value = CHOCOLATES_DEMO.map((c) => ({ ...c }))
    await clearPersistedChocolatesCatalog()
    reconcileSlotsAndBrushAfterCatalogChange()
    slotChocolateIds.value = buildAssortedSlots(totalSlots.value, activeChocolates.value)
  }

  // ── Admin Panel Ready Box Sets CRUD (persisted in IndexedDB) ───────────────
  async function hydrateReadyBoxSets() {
    if (readyBoxSetsHydrated.value) return
    readyBoxSetsHydrated.value = true
    const stored = await loadReadySetsCatalog()
    if (stored) {
      readyBoxSets.value = stored
    }
  }

  async function addReadyBoxSet(item: ReadyBoxSet) {
    readyBoxSets.value = [
      {
        ...item,
        chocolateIds: [...item.chocolateIds],
        lidText: item.lidText ? { ...item.lidText } : undefined,
        createdAt: item.createdAt ?? new Date().toISOString(),
      },
      ...readyBoxSets.value,
    ]
    await saveReadySetsCatalog(readyBoxSets.value)
  }

  async function updateReadyBoxSet(id: string, patch: Partial<ReadyBoxSet>) {
    readyBoxSets.value = readyBoxSets.value.map((s) =>
      s.id === id
        ? {
            ...s,
            ...patch,
            id: s.id,
            chocolateIds: patch.chocolateIds ? [...patch.chocolateIds] : [...s.chocolateIds],
            lidText: patch.lidText !== undefined ? (patch.lidText ? { ...patch.lidText } : undefined) : s.lidText,
          }
        : s,
    )
    await saveReadySetsCatalog(readyBoxSets.value)
  }

  async function deleteReadyBoxSet(id: string) {
    readyBoxSets.value = readyBoxSets.value.filter((s) => s.id !== id)
    if (activeReadySetId.value === id) activeReadySetId.value = null
    await saveReadySetsCatalog(readyBoxSets.value)
  }

  async function toggleReadyBoxSetActive(id: string) {
    const target = readyBoxSets.value.find((s) => s.id === id)
    if (!target) return
    await updateReadyBoxSet(id, { isActive: target.isActive === false ? true : false })
  }

  async function resetReadyBoxSetsToDemo() {
    readyBoxSets.value = READY_BOX_SETS_DEMO.map((s) => ({
      ...s,
      chocolateIds: [...s.chocolateIds],
      lidText: s.lidText ? { ...s.lidText } : undefined,
    }))
    activeReadySetId.value = null
    await clearPersistedReadySetsCatalog()
  }

  /**
   * Loads a curated ready-made box set into the configurator state.
   */
  function applyReadyBoxSet(setId: string, targetStep: ConfigStepId = 'box') {
    const set = readyBoxSets.value.find((s) => s.id === setId)
    if (!set) return
    const model = boxModels.value.find((m) => m.id === set.boxModelId) ?? boxModels.value[0]
    if (!model) return

    selectedBoxModelId.value = model.id
    selectedOuterColorId.value = outerColors.value.some((c) => c.id === set.outerColorId)
      ? set.outerColorId
      : model.defaultOuterColorId
    selectedInnerColorId.value = innerColors.value.some((c) => c.id === set.innerColorId)
      ? set.innerColorId
      : model.defaultInnerColorId

    // Cover image preset (clear any uploaded custom cover)
    if (customCoverUrl.value?.startsWith('blob:')) {
      URL.revokeObjectURL(customCoverUrl.value)
    }
    customCoverUrl.value = null
    customCoverName.value = null
    if (model.supportsCoverImage) {
      const nextCoverId =
        set.coverId && lidCovers.value.some((c) => c.id === set.coverId)
          ? set.coverId
          : (model.defaultCoverId ?? lidCovers.value[0]?.id ?? 'cover-kharybulbul')
      selectedCoverId.value = nextCoverId
    }

    // Lid text
    if (set.lidText) {
      lidText.value = {
        enabled: Boolean(set.lidText.enabled),
        title: set.lidText.title ?? '',
        subtitle: set.lidText.subtitle ?? '',
        dedication: set.lidText.dedication ?? '',
        fontFamily: set.lidText.fontFamily ?? 'display',
        colorId: set.lidText.colorId ?? (selectedOuterColorId.value === 'sky-azure' ? 'emerald' : 'gold'),
        position: set.lidText.position ?? 'center',
      }
    } else {
      lidText.value = {
        enabled: false,
        title: 'Sevgi ilə',
        subtitle: 'Xarıbülbül',
        dedication: '',
        fontFamily: 'display',
        colorId: selectedOuterColorId.value === 'sky-azure' ? 'emerald' : 'gold',
        position: 'center',
      }
    }

    // Chocolates (fit strictly to the box's tray size)
    const nextTotal = model.trayCols * model.trayRows
    const allChocIds = new Set(chocolates.value.map((c) => c.id))
    slotChocolateIds.value = Array.from({ length: nextTotal }, (_, idx) => {
      const candidate = set.chocolateIds[idx] ?? null
      return candidate && allChocIds.has(candidate) ? candidate : null
    })
    selectedSlotIndex.value = null

    // Music
    if (model.supportsMusic) {
      selectedMusicId.value =
        set.musicId && musicTracks.value.some((m) => m.id === set.musicId)
          ? set.musicId
          : (set.musicId === null ? null : (musicTracks.value[0]?.id ?? null))
    }

    activeReadySetId.value = set.id

    // Navigate to requested step (fallback safely if box doesn't support it)
    const allowed = getStepsForBox(model)
    activeStep.value = allowed.some((s) => s.id === targetStep) ? targetStep : 'box'
    manualViewOverride.value = targetStep === 'chocolates' ? 'open' : 'closed'
    zoomBoost.value = 0
  }

  // Trigger hydration lazily as soon as store initializes
  void hydrateChocolates()
  void hydrateReadyBoxSets()

  function selectMusic(trackId: string | null) {
    activeReadySetId.value = null
    selectedMusicId.value = trackId
  }

  function finalizeOrderText() {
    orderSubmittedAt.value = new Date()
    savedOrderText.value = liveOrderText.value
    return savedOrderText.value
  }

  function resetOrderCode() {
    orderCode.value = generateOrderCode()
    orderSubmittedAt.value = null
  }

  return {
    // catalogs
    boxModels,
    outerColors,
    innerColors,
    lidCovers,
    chocolates,
    activeChocolates,
    chocolatesHydrated,
    readyBoxSets,
    activeReadyBoxSets,
    readyBoxSetsHydrated,
    activeReadySetId,
    activeReadySet,
    musicTracks,
    // active model & dynamic step list
    selectedBoxModelId,
    selectedBoxModel,
    totalSlots,
    availableSteps,
    // view
    activeStep,
    manualViewOverride,
    cameraPreset,
    // selections
    selectedOuterColorId,
    selectedInnerColorId,
    selectedOuterColor,
    selectedInnerColor,
    selectedCoverId,
    selectedCover,
    customCoverUrl,
    customCoverName,
    coverImageOpacity,
    coverImageFit,
    activeCoverImageUrl,
    lidText,
    slotChocolateIds,
    activeChocolateBrushId,
    activeChocolateBrush,
    selectedSlotIndex,
    selectedMusicId,
    selectedMusic,
    // pricing & order
    customer,
    orderCode,
    orderSubmittedAt,
    savedOrderText,
    filledSlotCount,
    chocolateCounts,
    prices,
    liveOrderText,
    // actions
    selectBoxModel,
    setStep,
    setManualView,
    adjustZoom,
    resetCamera,
    selectOuterColor,
    selectInnerColor,
    selectPresetCover,
    uploadCustomCover,
    clearCustomCover,
    getChocolateBySlot,
    assignChocolateToSlot,
    addChocolateToNextEmptySlot,
    fillAllWithChocolate,
    autoAssortChocolates,
    clearAllSlots,
    hydrateChocolates,
    addChocolate,
    updateChocolate,
    deleteChocolate,
    toggleChocolateActive,
    resetChocolatesToDemo,
    hydrateReadyBoxSets,
    addReadyBoxSet,
    updateReadyBoxSet,
    deleteReadyBoxSet,
    toggleReadyBoxSetActive,
    resetReadyBoxSetsToDemo,
    applyReadyBoxSet,
    selectMusic,
    finalizeOrderText,
    resetOrderCode,
  }
})
