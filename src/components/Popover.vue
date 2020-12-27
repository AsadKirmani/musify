<template>
    <ion-content>
        <ion-list>
            <ion-item href="/">
                Popover 1
            </ion-item>
            <ion-item>
                Popover 2
            </ion-item>
            <ion-item>
                Popover 3
            </ion-item>
            <ion-item>
                Popover 4
            </ion-item>
            <ion-item>
                Popover 5
            </ion-item>
        </ion-list>
    </ion-content>
</template>

<script>
import { IonContent, IonList, IonItem, } from '@ionic/vue'
export default {
    name: "Popover",
    components: { IonContent, IonList, IonItem, }
}
</script>