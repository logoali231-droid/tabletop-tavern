import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
// @ts-ignore CSS imports are resolved by the bundler.
import "./index.css"

// PWA: registra o service worker só no build de produção, em https. Em dev o
// cache atrapalharia o HMR, e em http o navegador nem permite registrar.
const canInstallWorker = import.meta.env.PROD
  && 'serviceWorker' in navigator
  && location.protocol === 'https:';

if (canInstallWorker) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* sem service worker o jogo funciona igual, só não abre offline */
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)