<template>
    <ion-page>
        <ion-header>
            <ion-toolbar>
                <ion-buttons slot="start">
                    <ion-back-button default-href="/" />
                </ion-buttons>
                <ion-title>Login</ion-title>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding" :class="{ 'has-player': !!player.currentSong }">
            <div class="login-wrapper">
                <div class="brand-icon" aria-hidden="true">
                    <ion-icon :icon="musicalNotes" />
                </div>

                <h1>Musify</h1>
                <p class="subtitle">
                    Songs upload aur manage karne ke liye Google account se continue karo.
                </p>

                <ion-text v-if="authStore.errorMessage" color="danger">
                    <p class="error-text">{{ authStore.errorMessage }}</p>
                </ion-text>

                <ion-button expand="block" class="google-btn" :disabled="authStore.isLoading"
                    @click="handleGoogleLogin">
                    <ion-spinner v-if="authStore.isLoading" name="crescent" />
                    <template v-else>
                        <ion-icon slot="start" :icon="logoGoogle" />
                        Continue with Google
                    </template>
                </ion-button>
            </div>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import {
    IonPage,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonIcon,
    IonButton,
    IonText,
    IonSpinner,
} from '@ionic/vue'
import { musicalNotes, logoGoogle } from 'ionicons/icons'
import { useAuthStore } from '../stores/auth'
import { usePlayerStore } from '../stores/player'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const player = usePlayerStore()

async function handleGoogleLogin() {
    const ok = await authStore.loginWithGoogle()
    if (!ok) return

    const rawRedirect = route.query.redirect
    const safeRedirect =
        typeof rawRedirect === 'string' &&
            rawRedirect.startsWith('/') &&
            !rawRedirect.startsWith('//')
            ? rawRedirect
            : '/'

    await router.replace(safeRedirect)
}
</script>

<style scoped>
.login-wrapper {
    min-height: 100%;
    max-width: 360px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 10px;
}

.brand-icon {
    width: 68px;
    height: 68px;
    border-radius: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--ion-color-step-100, rgba(128, 128, 128, 0.16));
    color: var(--ion-color-primary);
    font-size: 34px;
}

h1 {
    margin: 6px 0 0;
    font-size: 26px;
    font-weight: 700;
}

.subtitle {
    margin: 0 0 12px;
    font-size: 14px;
    color: var(--ion-color-medium);
    line-height: 1.5;
}

.error-text {
    margin: 0;
    font-size: 13px;
}

.google-btn {
    width: 100%;
    margin-top: 8px;
}

.has-player {
    --padding-bottom: 140px;
}
</style>