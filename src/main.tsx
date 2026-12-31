import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

declare global {
  interface Window {
    __applyPwaUpdate?: () => Promise<void>;
  }
}

// Registra el Service Worker en modo prompt controlado: NUNCA recarga a mitad de un examen.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onOfflineReady() {
      window.dispatchEvent(new CustomEvent('pwa:offline-ready'));
    },
    onNeedRefresh() {
      window.__applyPwaUpdate = () => updateSW(true);
      window.dispatchEvent(new CustomEvent('pwa:need-refresh'));
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
