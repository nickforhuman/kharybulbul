<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const transitionName = ref<'page-slide-next' | 'page-slide-prev'>('page-slide-next')

watch(
  () => route.meta.order,
  (nextOrder, prevOrder) => {
    const next = typeof nextOrder === 'number' ? nextOrder : 0
    const prev = typeof prevOrder === 'number' ? prevOrder : 0
    transitionName.value = next >= prev ? 'page-slide-next' : 'page-slide-prev'
  },
)
</script>

<template>
  <div class="relative min-h-svh overflow-x-clip bg-ivory text-emerald-deep">
    <RouterView v-slot="{ Component, route: currentRoute }">
      <Transition :name="transitionName" mode="out-in">
        <component :is="Component" :key="currentRoute.path" />
      </Transition>
    </RouterView>
  </div>
</template>
