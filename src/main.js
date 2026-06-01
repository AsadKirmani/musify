import { createApp } from 'vue'
import App from './App.vue'
import router from './router';
import firebase from 'firebase/compat/app';
import VuePlyr from 'vue-plyr'
import 'vue-plyr/dist/vue-plyr.css'

import { IonicVue } from '@ionic/vue';

/* Core CSS required for Ionic components to work properly */
import '@ionic/vue/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/float-elements.css';
import '@ionic/vue/css/text-alignment.css';
import '@ionic/vue/css/text-transformation.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';



/* Theme variables */
import './theme/variables.css';


const readEnv = (key) => {
  const value = process.env[key];
  if (!value) {
    return '';
  }

  return String(value).trim().replace(/,$/, '');
};

const projectId = readEnv('VUE_APP_projectId');
const configuredBucket = readEnv('VUE_APP_storageBucket');
const storageBucket = configuredBucket || `${projectId}.firebasestorage.app`;

const firebaseConfig = {
  apiKey: readEnv('VUE_APP_apiKey'),
  authDomain: readEnv('VUE_APP_authDomain'),
  projectId,
  storageBucket,
  messagingSenderId: readEnv('VUE_APP_messagingSenderId'),
  appId: readEnv('VUE_APP_appId'),
  measurementId: readEnv('VUE_APP_measurementId')
};
firebase.initializeApp(firebaseConfig);

const app = createApp(App)
  .use(IonicVue)
  .use(router)
  .use(VuePlyr);
  
router.isReady().then(() => {
  app.mount('#app');
});