import { createRouter, createWebHistory } from '@ionic/vue-router';
import Home from '../views/Home.vue'
import Upload from '../views/Upload.vue'

const routes = [
  {
    path: '/',
    component: Home
  },
  {
    path: '/uploads',
    component: Upload
  },
]

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes
})

export default router
