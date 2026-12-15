import { createApp } from 'vue'
import App from './App.vue'
import { installElement } from './plugins/element.js'
import router from './router'
import { createLiveSubsStore } from './store'

const documentsPath = await window.liveSubs.invoke('getDocumentsPath')
const store = createLiveSubsStore(documentsPath)
const app = createApp(App)
installElement(app)
app.use(store).use(router).mount('#app')
window.liveSubs.send('updateSettings', store.getters.settingsAndTemplates)
