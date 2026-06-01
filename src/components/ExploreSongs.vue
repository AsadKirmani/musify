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
      <ion-list class="ion-padding">
        <ion-item v-for="song in songs" :key="song.src" @click="playTrack(song)" button="true">
        <ion-thumbnail>
          <img :src="song.albumArt">
        </ion-thumbnail>
          <ion-label class="ion-padding">
            <h3>{{song.trackName}}</h3>
          <p>{{song.artistName}}</p>
          </ion-label>
          <p>{{duration}}</p>
      </ion-item>
      </ion-list>
        <ion-button @click="openToast">Open Toast</ion-button>
    </ion-content>
    <ion-footer>
          <ion-item>
            <ion-thumbnail>
              <img :src="currentTrack.albumArt"/>
            </ion-thumbnail>
            <ion-label class="ion-padding">
            <h3>{{currentTrack.trackName}}</h3>
          <p>{{currentTrack.artistName}}</p>
          </ion-label>
            <ion-icon slot="end" :icon="play" @click="playTrack()" v-if="isPaused"></ion-icon>
          <ion-icon slot="end" :icon="pause" @click="pauseTrack()" v-if="!isPaused"></ion-icon>
          </ion-item>
        </ion-footer>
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
IonIcon,
IonFooter,
IonList } from '@ionic/vue'
import {  ellipsisHorizontal, ellipsisVertical, play, pause} from 'ionicons/icons'
import Popover from './Popover.vue'
import firebase from 'firebase/compat/app'
import 'firebase/compat/firestore'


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
    IonIcon,
    IonFooter,
    IonList, },
    setup(){
      return {
         ellipsisHorizontal,
         ellipsisVertical,
         play,
         pause,
      }
    },
    data: () => ({
     songs: [],
     player: null,
     currentTrack:{
       
     },
     duration: null,
     isPlaying: false,
     albumArt: null,
     isPaused: true,
     index: 0
    }),
      created(){
        firebase.firestore().collection('uploads').get().then((snapshot) => {
              snapshot.forEach((doc) => {
                this.songs.push({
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
            this.player = new Audio
            this.player.onloadedmetadata = function()
            {
              this.generateTime()
            }
            
    },
    methods:{
      shuffleArray(songs) {
  for (let i = songs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [songs[i], songs[j]] = [songs[j], songs[i]];
  }

  return songs;
},
      setCurrentTrack() {
       this.currentTrack = this.songs[this.index]
       this.playTrack(this.currentTrack)
      },
         playTrack(song){
            this.currentTrack = song;
            this.player.src = this.currentTrack.src
             this.player.play()
             this.index = this.songs.indexOf(this.currentTrack)
             this.isPlaying = true
             this.isPaused = false
         },
         pauseTrack() {
            this.player.pause()
            this.isPlaying = false
            this.isPaused = true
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