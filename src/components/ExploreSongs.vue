<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
         <ion-buttons slot="end">
          <ion-button @click="openPopover">
            <ion-icon slot="icon-only" :icon="ellipsisVertical"></ion-icon>
          </ion-button>
        </ion-buttons>
        <ion-title>Musify</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
        <ion-item v-for="album in albums" :key="album.src">
        <ion-thumbnail>
          <img :src="album.albumArt">
        </ion-thumbnail>
          <ion-label>{{album.trackName}}</ion-label>
          <ion-icon slot="end" :icon="play" @click="playTrack(album)"></ion-icon>
      </ion-item>
        <ion-button @click="openToast">Open Toast</ion-button>
    </ion-content>
  </ion-page>
</template>

<script>

import { IonPage, 
IonHeader, 
IonToolbar, 
IonTitle, 
IonContent,
IonItem,
IonThumbnail,
IonLabel, 
toastController,
popoverController, 
IonButton,
IonButtons,
IonIcon, } from '@ionic/vue'
import {  ellipsisHorizontal, ellipsisVertical, play} from 'ionicons/icons'
import Popover from './Popover.vue'
import firebase from 'firebase/app'
import 'firebase/firestore'

export default {
    name: 'ExploreSongs',
    components: { IonPage, 
    IonHeader, 
    IonToolbar, 
    IonTitle, 
    IonContent,
    IonItem,
    IonThumbnail,
    IonLabel,
    IonButton,
    IonButtons,
    IonIcon, },
    setup(){
      return {
         ellipsisHorizontal,
         ellipsisVertical,
         play,
      }
    },
    data: () => ({
     albums: [],
     player: new Audio,
     current:{},
     duration: null,
     isPlaying: false
    }),
      created(){
        firebase.firestore().collection('uploads').get().then((snapshot) => {
              snapshot.forEach((doc) => {
                this.albums.push({
                  albumName: doc.data().albumName,
                  artistName: doc.data().artistName,
                  trackName: doc.data().trackName,
                  src: doc.data().songURL,
                  albumArt: doc.data().albumArtUrl,
                  year: doc.data().year,
                  uploadedAt: doc.data().uploadedAt
                })
              })
            }).then(() => {
             
            }).catch(err => {
              console.log(err.message)
            }),
            this.generateTime()
    },
    methods:{
         playTrack(album){
            if(typeof album.src !== "undefined"){
            this.current = album;
            this.player.src = this.current.src
           }
             this.player.play()
             this.isPlaying = true
         },
         pause() {
            this.player.pause()
            this.isPlaying = false
         },
         generateTime(){
           let durmin = Math.floor(this.player.duration / 60)
           let dursec = Math.floor(this.player.duration - durmin * 60)
           if (durmin < 10) {
             durmin = '0' + durmin
           }
           if (dursec < 10){
             dursec = '0' + dursec
           }
           this.duration = durmin + ':' + dursec
           console.log(this.duration)
         },
        async openToast() {
      const toast = await toastController
        .create({
          message: 'Your settings have been saved.',
          animated: true,
          duration: 2000
        })
      return toast.present();
    },
    async openPopover(ev) {
      const popover = await popoverController
        .create({
          component: Popover,
          cssClass: 'my-custom-class',
          event: ev,
          translucent: true
        })
      return popover.present();
    }
    }
}
</script>