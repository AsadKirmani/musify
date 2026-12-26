import { createRouter, createWebHistory } from "@ionic/vue-router";
import type { RouteRecordRaw } from "vue-router";
import HomeView from "../views/HomeView.vue";
import { useAuthStore } from "../stores/auth";

const routes: Array<RouteRecordRaw> = [
  {
    path: "/",
    name: "home",
    component: HomeView,
  },
  {
    path: "/login",
    name: "login",
    component: () => import("../views/LoginView.vue"),
  },
  {
    path: "/upload",
    name: "upload",
    meta: { requiresAuth: true },
    component: () => import("../views/UploadView.vue"),
  },
  {
    path: "/library",
    name: "library",
    meta: { requiresAuth: true },
    component: () => import("../views/LibraryView.vue"),
  },
  {
    path: "/liked",
    name: "liked",
    meta: { requiresAuth: true },
    component: () => import("../views/PlaylistView.vue"),
  },
  {
    path: "/playlists/:id",
    name: "playlist",
    meta: { requiresAuth: true },
    component: () => import("../views/PlaylistView.vue"),
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

// Always call useAuthStore() inside beforeEach (not at top level) so Pinia is initialized
router.beforeEach(async (to) => {
  const authStore = useAuthStore();
  await authStore.waitUntilReady();

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: "login", query: { redirect: to.fullPath } };
  }

  if (to.name === "login" && authStore.isAuthenticated) {
    return { name: "home" };
  }
});

export default router;
