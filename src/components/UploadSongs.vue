<template>
<ion-page>
  <ion-content>
    <ion-header>
    <ion-toolbar>
    <ion-title>Musify</ion-title>
  </ion-toolbar>
    </ion-header>
    <ion-grid>
      <ion-row>
        <ion-col>
          <ion-item v-if="album">
    <ion-input placeholder="Album" v-model="album"></ion-input>
          </ion-item>
        </ion-col>
        <ion-col>
          <ion-item v-if="title">
    <ion-input placeholder="Title" v-model="title"></ion-input>
          </ion-item>
        </ion-col>
      </ion-row>
      <ion-row>
        <ion-col>
          <ion-item v-if="artist">
    <ion-input placeholder="Artist" v-model="artist"></ion-input>
          </ion-item>
        </ion-col>
        <ion-col>
          <ion-item v-if="track">
    <ion-input placeholder="Track No." v-model="track"></ion-input>
          </ion-item>
        </ion-col>
      </ion-row>
  </ion-grid>
  <ion-list>
  <ion-item lines="none" v-if="picked == false">
    <input type="file" accept="audio" @change="filePicked"/>
  </ion-item>
  <ion-item v-if="imageUrl">
    <ion-thumbnail slot="start">
    <img :src="imageUrl" />
    </ion-thumbnail>
    <p>{{title}}</p>
  </ion-item>
  <ion-item v-if="uploadValue">
  <p>Uploaded {{uploadValue.toFixed() + "%"}}</p>
  </ion-item>
  </ion-list>
  <ion-button @click="saveSong()" expand="block" class="ion-padding">Upload</ion-button>
  </ion-content>
</ion-page>
</template>

<script>
import {
         IonPage,
         IonHeader,
         IonToolbar,
         IonTitle,
         IonButton,
         alertController,
         IonList,
         IonItem,
         IonInput,
         IonContent,
         IonGrid,
         IonCol,
         IonRow,
         IonThumbnail } from '@ionic/vue';
import { ref } from 'vue'
import firebase from 'firebase/compat/app'
import 'firebase/compat/storage'
import 'firebase/compat/firestore'
const jsmediatags = require('jsmediatags/dist/jsmediatags.min.js');

export default {
  name: 'UploadSongs',
  components: {
                IonPage,
                IonHeader, 
                IonToolbar, 
                IonTitle, 
                IonButton,
                IonItem,
                IonList, 
                IonInput, 
                IonContent, 
                IonGrid, 
                IonCol, 
                IonRow,
                IonThumbnail },
  setup() {
    const isOpenRef = ref(false);
    const setOpen = (state) => isOpenRef.value = state;
    const buttons = ['Ok'];

    return { buttons, isOpenRef, setOpen }
  },
  data:() => ({
    song: null,
    file: null,
    fileName: null,
    uploadValue: null,
    uploadedImageValue: null,
    songUrl: null,
    albumArt: null,
    picked: false,
    imageUrl: '',
    title: '',
    album: '',
    artist: '',
    track: '',
    year: '',
  }),
  methods:{
    onFilePicked(event) {
    this.file = event.target.files[0];
    if(this.file != undefined) {
      this.fileName =  `${this.file.name}`;
    if(this.fileName.lastIndexOf('.') <= 0) {                  
      return alert('Please pick a valid file')                   
      }
       const fileReader = new FileReader();
    fileReader.addEventListener('load', () => {                
      this.songUrl = fileReader.result;
    this.song= this.file;
    });
    fileReader.readAsArrayBuffer(this.file)
} else {                                                 
this.songUrl = null, 
this.albumArt = null,                                           
this.song = null                                             
}
  },
  filePicked(event){
  var file = event.target.files[0]
  this.picked = true
  this.fileName = file.name;
  jsmediatags.read(file, {
    onSuccess: (tag) => {
       this.imageUrl = tag.tags.picture;
       this.title = tag.tags.title,
       this.artist = tag.tags.artist,
       this.year = tag.tags.year,
       this.album = tag.tags.album,
       this.track = tag.tags.track
     if(this.imageUrl){
       var base64String = "";
        for (var i = 0; i < this.imageUrl.data.length; i++) {
            base64String += String.fromCharCode(this.imageUrl.data[i]);
        }
        var base64 = "data:" + this.imageUrl.format + ";base64," +
                window.btoa(base64String);
        this.imageUrl = base64;
     } else {
        this.imageUrl = null;
     }
     this.song = file;
    },
    onError: (error) => {
      console.log(error)
    }
  })
},
  saveSong(){
    const storageRef =  firebase.storage().ref(`songs/${this.album}/${this.title}/${this.fileName}`).put(this.song);
    //const imageRef = firebase.storage().ref(`songs/${this.album}/${this.title}`);
    
    storageRef.on('state_changed', snapshot => {
      this.uploadValue = (snapshot.bytesTransferred/snapshot.totalBytes)*100;
    }, error => {console.log(error.message)},
    ()=>{this.uploadValue = 100;
    storageRef.snapshot.ref.getDownloadURL().then(downloadURL => {
      this.songUrl = downloadURL;
     })//.then(() => {
    //   imageRef.putString(this.imageUrl, 'data_url');
    // })
    .then(() => {
      firebase.firestore().collection('uploads').doc(this.title).set({
        trackName: this.title,
        albumName: this.album,
        artistName: this.artist,
        trackNumber: this.track,
        year: this.year,
        songURL: this.songUrl,
        albumArtUrl: this.imageUrl,
        uploadedAt: new Date()
      })
    })
    .then(async () => {
    this.uploadValue = null;
  const alert = await alertController
         .create({
          cssClass: 'my-custom-class',
          header: 'Thank You',
          message: this.fileName + '  has been uploaded!' + '  you can download it here  ' + this.songUrl,
          buttons: ['OK'],
         });
        return alert.present();
 })
    })                                        
  },
    }
}
</script>

<style scoped>
#container {
  text-align: center;
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
}

#container strong {
  font-size: 20px;
  line-height: 26px;
}

#container p {
  font-size: 16px;
  line-height: 22px;
  color: #8c8c8c;
  margin: 0;
}

#container a {
  text-decoration: none;
}
.img-container{
  border-radius:15px;
  height: 150px;
  width: 150px;
  margin-bottom: 0%;
}
.img-container .cover {
height: 150px;
width: 150px;
border-radius: 15px;
}
.song-info{
  top: 165px;
  margin: 0;
  padding: 0;
  width: 200px;
  height:100px;
  position: absolute;
}
</style>