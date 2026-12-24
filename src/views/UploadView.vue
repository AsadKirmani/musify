<template>
    <ion-page>
        <ion-header>
            <ion-toolbar>
                <ion-title>Musify</ion-title>
                <ion-buttons slot="start">
                    <ion-back-button default-href="/" />
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <p>Yahan se songs upload honge.</p>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import {
    IonPage,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonButtons,
    IonBackButton,
} from '@ionic/vue'
</script>