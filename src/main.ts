import { createApp } from "vue";
import { createPinia } from "pinia";
import { IonicVue } from "@ionic/vue";

import App from "./App.vue";
import router from "./router";

/* Ionic ki zaroori core CSS */
import "@ionic/vue/css/core.css";

/* Ionic ka basic mobile styling aur reset */
import "@ionic/vue/css/normalize.css";
import "@ionic/vue/css/structure.css";
import "@ionic/vue/css/typography.css";

/* Helpful utility classes (ion-padding, ion-text-center etc.) */
import "@ionic/vue/css/padding.css";
import "@ionic/vue/css/flex-utils.css";
import "@ionic/vue/css/text-alignment.css";

/* Ionic 8 ka built-in system dark/light theme */
import "@ionic/vue/css/palettes/dark.system.css";

const app = createApp(App).use(IonicVue).use(createPinia()).use(router);

router.isReady().then(() => {
  app.mount("#app");
});
