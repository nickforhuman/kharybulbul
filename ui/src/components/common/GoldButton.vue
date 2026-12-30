<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'emerald' | 'gold' | 'outline' | 'ghost'
    size?: 'sm' | 'md' | 'lg'
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
    block?: boolean
  }>(),
  {
    variant: 'emerald',
    size: 'md',
    type: 'button',
    disabled: false,
    block: false,
  },
)
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    class="group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full font-medium tracking-[0.04em] transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:pointer-events-none disabled:opacity-50"
    :class="[
      block ? 'w-full' : '',
      size === 'sm' && 'px-4 py-2 text-xs',
      size === 'md' && 'px-6 py-3 text-sm',
      size === 'lg' && 'px-10 py-4 text-sm sm:text-[15px]',
      variant === 'emerald' &&
        'emerald-luxury-bg border border-gold/45 text-white shadow-[0_14px_30px_-12px_rgba(11,51,40,0.48)] hover:-translate-y-0.5 hover:border-gold-light hover:shadow-[0_18px_36px_-12px_rgba(11,51,40,0.58)] active:translate-y-0',
      variant === 'gold' &&
        'gold-foil-bg border border-gold-deep/20 text-emerald-deep shadow-gold hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0',
      variant === 'outline' &&
        'border border-gold/45 bg-white/80 text-emerald-deep hover:border-gold hover:bg-gold-pale/45',
      variant === 'ghost' &&
        'border border-transparent bg-transparent text-emerald-deep/80 hover:bg-emerald-soft hover:text-emerald-deep',
    ]"
  >
    <span
      v-if="variant === 'emerald' || variant === 'gold'"
      class="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
    />
    <span class="relative z-10 inline-flex items-center gap-2">
      <slot />
    </span>
  </button>
</template>
