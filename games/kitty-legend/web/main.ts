import {createApp, watchEffect} from 'vue'
import {isMonochrome, preferences} from './settings/SettingsState.ts'
import App from './App.vue'
import './styles/style.css'

watchEffect(() => {
    const root = document.documentElement
    const strength = preferences.value.concealment
    root.classList.toggle('monochrome', isMonochrome.value)
    root.classList.toggle('subdued', isMonochrome.value && strength > 0)
    root.style.setProperty('--concealment', String(strength))
})
createApp(App).mount('#app')
