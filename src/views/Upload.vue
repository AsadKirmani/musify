<template>
    <ion-content>
        <UploadSongs />
    </ion-content>
</template>

<script>
import UploadSongs from '../components/UploadSongs.vue'
import { IonContent } from '@ionic/vue'
export default {
    name: 'Upload',
    components: { UploadSongs, IonContent },
    data: () => ({

    })
}
</script>