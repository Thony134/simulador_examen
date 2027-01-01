import { Component, StrictMode, type ReactNode } from 'react';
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

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <main style={{ padding: '2rem 1.25rem', fontFamily: 'system-ui, sans-serif', color: '#10233b' }}>
          <h1>Algo se interrumpió</h1>
          <p>Tu examen en curso está guardado en este dispositivo. Recarga para continuar donde ibas.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ background: '#14509e', color: '#fff', border: 0, borderRadius: 10, padding: '0.9rem 1.4rem', fontSize: '1rem' }}
          >
            Recargar y continuar
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
