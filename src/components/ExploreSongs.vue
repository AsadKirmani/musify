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
        <ion-item v-if="isLoading" lines="none">
          <ion-label>Loading songs...</ion-label>
        </ion-item>
        <ion-item v-else-if="loadError" lines="none">
          <ion-label>{{ loadError }}</ion-label>
        </ion-item>
        <ion-item v-else-if="songs.length === 0" lines="none">
          <ion-label>No songs found yet.</ion-label>
        </ion-item>
        <ion-item v-for="song in songs" :key="song.id" @click="playTrack(song)" button="true" :class="{ 'playing': isCurrentTrack(song) && !isPaused }">
        <ion-thumbnail>
          <img :src="song.albumArt || defaultAlbumArt">
        </ion-thumbnail>
          <ion-label class="ion-padding">
            <h3>{{song.trackName}}</h3>
          <p>{{song.artistName}}</p>
          </ion-label>
          <p>{{song.duration || '--:--'}}</p>
      </ion-item>
      </ion-list>
      
    </ion-content>
    <ion-footer>
          <ion-item v-show="currentTrack && currentTrack.src" lines="none" style="transform: translateY(-10px); transition: transform 0.3s ease;">
            <ion-thumbnail>
              <img :src="currentTrack.albumArt || defaultAlbumArt"/>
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

const SONGS_CACHE_KEY = 'musify:songs-cache:v1'
const SONGS_CACHE_TTL_MS = 5 * 60 * 1000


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
    currentTrack: {
     trackName: 'No track selected',
     artistName: '',
     albumArt: '',
     src: ''
    },
     duration: null,
     isPlaying: false,
     albumArt: null,
     isPaused: true,
     index: 0,
     isLoading: false,
     loadError: '',
     defaultAlbumArt: 'https://dummyimage.com/120x120/ebeff2/6b7280.png&text=Track'
    }),
      async created(){
        this.player = new Audio()
        this.player.onloadedmetadata = () => {
          this.generateTime()
        }
        this.player.onplay = () => {
          this.isPlaying = true
          this.isPaused = false
        }
        this.player.onpause = () => {
          this.isPlaying = false
          this.isPaused = true
        }
        this.player.onended = () => {
          this.isPlaying = false
          this.isPaused = true
        }
        await this.loadSongs()
    },
    methods:{
      async loadSongs() {
        this.isLoading = true
        this.loadError = ''

        try {
          const cachedSongs = this.readSongsCache()
          if (cachedSongs !== null) {
            this.songs = cachedSongs
            return
          }

          const snapshot = await firebase.firestore().collection('uploads').get()
          this.songs = snapshot.docs
            .map((doc) => {
              const data = doc.data()
              return {
                id: doc.id,
                albumName: data.albumName || '',
                artistName: data.artistName || 'Unknown artist',
                trackName: data.trackName || doc.id,
                src: data.songURL || '',
                albumArt: data.albumArtUrl || '',
                year: data.year || '',
                uploadedAt: data.uploadedAt || null,
                duration: '--:--'
              }
            })
            .filter((song) => song.src)

          await Promise.all(this.songs.map((song) => this.loadSongDuration(song)))
          this.writeSongsCache(this.songs)
        } catch (err) {
          console.log(err)
          this.loadError = err && err.message ? err.message : 'Failed to load songs.'
        } finally {
          this.isLoading = false
        }
      },
      readSongsCache() {
        try {
          const cacheValue = localStorage.getItem(SONGS_CACHE_KEY)
          if (!cacheValue) {
            return null
          }

          const parsed = JSON.parse(cacheValue)
          const isExpired = Date.now() - parsed.cachedAt > SONGS_CACHE_TTL_MS
          if (!parsed || !Array.isArray(parsed.songs) || isExpired) {
            localStorage.removeItem(SONGS_CACHE_KEY)
            return null
          }

          return parsed.songs
        } catch (error) {
          console.log(error)
          localStorage.removeItem(SONGS_CACHE_KEY)
          return null
        }
      },
      writeSongsCache(songs) {
        try {
          localStorage.setItem(SONGS_CACHE_KEY, JSON.stringify({
            cachedAt: Date.now(),
            songs
          }))
        } catch (error) {
          console.log(error)
        }
      },
      loadSongDuration(song) {
        if (song.duration && song.duration !== '--:--') {
          return Promise.resolve()
        }

        return new Promise((resolve) => {
          const tempPlayer = new Audio()
          tempPlayer.preload = 'metadata'
          tempPlayer.src = song.src

          tempPlayer.onloadedmetadata = () => {
            song.duration = this.formatDuration(tempPlayer.duration)
            resolve()
          }

          tempPlayer.onerror = () => {
            song.duration = '--:--'
            resolve()
          }
        })
      },
      formatDuration(durationInSeconds) {
        if (!Number.isFinite(durationInSeconds) || durationInSeconds <= 0) {
          return '--:--'
        }

        const durmin = Math.floor(durationInSeconds / 60)
        const dursec = Math.floor(durationInSeconds % 60)
        return `${String(durmin).padStart(2, '0')}:${String(dursec).padStart(2, '0')}`
      },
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
         async playTrack(song){
            const trackToPlay = song || this.currentTrack
            if (!trackToPlay || !trackToPlay.src) {
              return
            }

            if (this.player.src !== trackToPlay.src) {
              this.player.src = trackToPlay.src
            }

            this.currentTrack = trackToPlay
            this.index = this.songs.findIndex((item) => item.id === this.currentTrack.id)

            try {
              await this.player.play()
              this.isPlaying = true
              this.isPaused = false
            } catch (error) {
              console.log(error)
              this.isPlaying = false
              this.isPaused = true
            }
         },
         pauseTrack() {
            this.player.pause()
            this.isPlaying = false
            this.isPaused = true
         },
         generateTime(){
           this.duration = this.formatDuration(this.player.duration)
         },
         isCurrentTrack(song) {
           return !!this.currentTrack && this.currentTrack.id === song.id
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

<style scoped>
.playing {
  --background: var(--ion-color-primary);
  --color: var(--ion-color-primary-contrast);
}

.playing ion-label h3,
.playing ion-label p,
.playing > p {
  color: var(--ion-color-primary-contrast);
}

</style>