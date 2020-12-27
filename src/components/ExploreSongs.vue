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
    <ion-content class="ion-padding">
        <ion-list v-for="album in albums" :key="album.uploadedAt">
        <ion-item>{{album.trackName}}
        <audio :src="album.Url" controls/>
        </ion-item>
        </ion-list>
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
IonList, 
toastController,
popoverController, 
IonButton,
IonButtons,
IonIcon, } from '@ionic/vue'
import {  ellipsisHorizontal, ellipsisVertical, } from 'ionicons/icons'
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
    IonList,
    IonButton,
    IonButtons,
    IonIcon, },
    setup(){
      return {
         ellipsisHorizontal,
         ellipsisVertical,
      }
    },
    data: () => ({
     albums: [],
    }),
      created(){
        firebase.firestore().collection('uploads').get().then((snapshot) => {
              snapshot.forEach((doc) => {
                this.albums.push({
                  albumName: doc.data().albumName,
                  artistName: doc.data().artistName,
                  trackName: doc.data().trackName,
                  Url: doc.data().songURL,
                  year: doc.data().year,
                  uploadedAt: doc.data().uploadedAt
                })
              })
            }).then(() => {
             
            }).catch(err => {
              console.log(err.message)
            })
        // this.generateTime();
    },
    computed:{
       sources(){
         return this.albums.map((album) => {
         return album.Url
         })
       }
    },
    methods:{
        // playTrack(){
        //    if(this.track.pause()){
        //    this.track.play()
        //    } else {
        //      this.song.pause()
        //    }
        // },
        // generateTime(){
        //   let durmin = Math.floor(this.track.duration / 60)
        //   let dursec = Math.floor(this.track.duration - durmin * 60)
        //   if (durmin < 10) {
        //     durmin = '0' + durmin
        //   }
        //   if (dursec < 10){
        //     dursec = '0' + dursec
        //   }
        //   this.duration = durmin + ':' + dursec
        // },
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