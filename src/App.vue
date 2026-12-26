<template>
  <ion-app>
    <div class="app-shell">
      <div class="app-body">
        <aside v-if="showSidebar" class="app-sidebar" aria-label="Primary navigation">
          <button type="button" class="sidebar-brand" @click="router.push('/')">
            <img src="/musify-logo.svg" alt="Musify logo" class="brand-logo" />
            <span>Musify</span>
          </button>

          <nav class="sidebar-nav">
            <button type="button" class="nav-item" :class="{ active: route.path === '/' }" @click="router.push('/')">
              <ion-icon :icon="route.path === '/' ? home : homeOutline" />
              <span>Home</span>
            </button>

            <button type="button" class="nav-item" :class="{ active: route.path === '/library' }"
              @click="router.push('/library')">
              <ion-icon :icon="route.path === '/library' ? albums : albumsOutline" />
              <span>Library</span>
            </button>

            <button type="button" class="nav-item" :class="{ active: route.path === '/liked' }"
              @click="router.push('/liked')">
              <ion-icon :icon="route.path === '/liked' ? heart : heartOutline" />
              <span>Liked Songs</span>
              <span v-if="libraryStore.likedCount > 0" class="nav-count">
                {{ libraryStore.likedCount }}
              </span>
            </button>

            <button type="button" class="nav-item" :class="{ active: route.path === '/upload' }"
              @click="router.push('/upload')">
              <ion-icon :icon="cloudUploadOutline" />
              <span>Upload</span>
            </button>
          </nav>

          <div v-if="authStore.isAuthenticated && libraryStore.playlists.length > 0" class="sidebar-playlists">
            <div class="sidebar-section-label">Playlists</div>
            <button v-for="pl in libraryStore.playlists" :key="pl.id" type="button" class="playlist-link"
              :class="{ active: route.path === `/playlists/${pl.id}` }" @click="router.push(`/playlists/${pl.id}`)">
              <ion-icon :icon="musicalNotes" />
              <span>{{ pl.name }}</span>
            </button>
          </div>

          <div class="sidebar-footer">
            <button v-if="authStore.isAuthenticated" type="button" class="nav-item" @click="authStore.logout()">
              <ion-icon :icon="logOutOutline" />
              <span>Logout</span>
            </button>
            <button v-else type="button" class="nav-item" @click="router.push('/login')">
              <ion-icon :icon="logInOutline" />
              <span>Login</span>
            </button>
          </div>
        </aside>

        <div class="app-viewport">
          <ion-router-outlet />
        </div>
      </div>

      <MiniPlayer />
    </div>
  </ion-app>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { IonApp, IonRouterOutlet, IonIcon } from "@ionic/vue";
import {
  home,
  homeOutline,
  albums,
  albumsOutline,
  heart,
  heartOutline,
  cloudUploadOutline,
  logInOutline,
  logOutOutline,
  musicalNotes,
} from "ionicons/icons";
import MiniPlayer from "./components/MiniPlayer.vue";
import { useAuthStore } from "./stores/auth";
import { useLibraryStore } from "./stores/library";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const libraryStore = useLibraryStore();

const showSidebar = computed(() => route.name !== "login");

watch(
  () => authStore.user?.uid ?? null,
  (uid) => {
    if (uid) {
      void libraryStore.loadLibrary(uid);
    } else {
      libraryStore.clearLibrary();
    }
  },
  { immediate: true },
);
</script>

<style scoped>
.app-shell {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  background: var(--musify-bg);
}

.app-body {
  flex: 1;
  min-height: 0;
  display: flex;
  position: relative;
}

.app-sidebar {
  display: none;
}

.app-viewport {
  flex: 1;
  min-width: 0;
  min-height: 0;
  position: relative;
}

@media (min-width: 960px) {
  .app-sidebar {
    width: 240px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    padding: 16px 12px;
    background: var(--musify-surface);
    border-right: 1px solid var(--musify-border);
    overflow-y: auto;
  }

  .sidebar-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 10px 18px;
    border: none;
    background: transparent;
    color: var(--musify-text);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    cursor: pointer;
    text-align: left;
  }

  .brand-logo {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    display: block;
  }

  .sidebar-nav {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .nav-item {
    width: 100%;
    padding: 10px 12px;
    border: none;
    border-radius: 10px;
    display: flex;
    align-items: center;
    gap: 12px;
    background: transparent;
    color: var(--musify-text-muted);
    font-size: 14px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
    transition: background-color 0.16s ease, color 0.16s ease;
  }

  .nav-item ion-icon {
    font-size: 19px;
    flex-shrink: 0;
  }

  .nav-item:hover {
    background: var(--musify-surface-hover);
    color: var(--musify-text);
  }

  .nav-item.active {
    background: var(--musify-accent-soft);
    color: var(--musify-accent);
    font-weight: 600;
  }

  .nav-count {
    margin-left: auto;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    opacity: 0.85;
  }

  .sidebar-playlists {
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid var(--musify-border);
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  .sidebar-section-label {
    padding: 0 12px 8px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--musify-text-muted);
  }

  .playlist-link {
    width: 100%;
    padding: 8px 12px;
    border: none;
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: 10px;
    background: transparent;
    color: var(--musify-text-muted);
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }

  .playlist-link ion-icon {
    font-size: 15px;
    flex-shrink: 0;
  }

  .playlist-link span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .playlist-link:hover {
    background: var(--musify-surface-hover);
    color: var(--musify-text);
  }

  .playlist-link.active {
    color: var(--musify-accent);
    font-weight: 600;
  }

  .sidebar-footer {
    margin-top: auto;
    padding-top: 12px;
    border-top: 1px solid var(--musify-border);
  }
}

@media (min-width: 1280px) {
  .app-sidebar {
    width: 256px;
  }
}
</style>