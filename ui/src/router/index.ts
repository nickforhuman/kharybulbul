import { createRouter, createWebHistory } from 'vue-router'
import LandingView from '@/views/LandingView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'landing',
      component: LandingView,
      meta: { order: 0, title: 'Xarıbülbül — Öz Qutunu Dizayn Et' },
    },
    {
      path: '/dizayn',
      name: 'configurator',
      component: () => import('@/views/ConfiguratorView.vue'),
      meta: { order: 1, title: 'Qutu Dizayneri — Xarıbülbül' },
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('@/views/AdminView.vue'),
      meta: { order: 2, title: 'Admin Panel — Xarıbülbül' },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.afterEach((to) => {
  if (typeof to.meta.title === 'string') {
    document.title = to.meta.title
  }
})

export default router
