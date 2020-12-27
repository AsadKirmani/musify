import { createRouter, createWebHistory } from '@ionic/vue-router';
import Home from '../views/Home.vue'
import Upload from '../views/Upload.vue'

const routes = [
  {
    path: '/',
    redirect: '/home'
  },
  {
    path: '/uploads',
    component: Upload
  },
  {
    path: '/home',
    component: Home,  
  },
]

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes
})

export default router
