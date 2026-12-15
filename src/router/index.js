import { createRouter, createWebHashHistory } from 'vue-router'
import Home from '../views/Home.vue'
import Image from '../views/Image.vue'
import Preferences from '../views/Preferences.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home
  },
  {
    path: '/images',
    name: 'Image',
    component: Image
  },
  {
    path: '/preferences',
    name: 'Preferences',
    component: Preferences
  },
  {
    path: '/episode/:id',
    name: 'episode',
    component: () => import('../views/Episode.vue')
  },
  {
    path: '/lowerthird/:id',
    name: 'lowerthird',
    component: () => import('../views/LowerThird.vue')
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
