<template>
  <ion-content>
    <ExploreSongs/>
  </ion-content>
</template>

<script lang="ts">
import { IonContent } from '@ionic/vue';
import  ExploreSongs  from '../components/ExploreSongs.vue';

export default {
  name: 'Home',
  components: { IonContent, ExploreSongs },
}
</script>