<template>
  <ion-app>
    <ion-router-outlet />
    <MiniPlayer />
  </ion-app>
</template>

<script setup lang="ts">
import { IonApp, IonRouterOutlet } from '@ionic/vue'
import MiniPlayer from './components/MiniPlayer.vue'
</script>
