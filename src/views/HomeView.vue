<template>
    <ion-page>
        <ion-header>
            <ion-toolbar>
                <ion-title>Musify</ion-title>
                <ion-buttons slot="end">
                    <ion-button router-link="/upload">Upload</ion-button>
                </ion-buttons>
            </ion-toolbar>
        </ion-header>

        <ion-content class="ion-padding">
            <p>Yahan songs ki list aayegi.</p>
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
    IonButton,
} from '@ionic/vue'
</script>