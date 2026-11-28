import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import { connectRouter } from './store'
import Overview from './views/Overview.vue'
import Orders from './views/Orders.vue'
import Channels from './views/Channels.vue'
import Products from './views/Products.vue'
import './app.css'

const router = createRouter({
  history: createWebHistory('/netto/app/'),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/orders', name: 'orders', component: Orders },
    { path: '/channels', name: 'channels', component: Channels },
    { path: '/products', name: 'products', component: Products },
  ],
})

connectRouter(router)
createApp(App).use(router).mount('#app')
