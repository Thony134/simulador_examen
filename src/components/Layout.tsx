import type { ReactNode } from 'react';
import {
  BookOpenCheck,
  History,
  Home,
  Moon,
  RefreshCw,
  Sun,
  Type,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import type { ThemeMode } from '../types/exam';

export type NavTab = 'home' | 'revancha' | 'history';

interface LayoutProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  dueRevanchaCount: number;
  isOnline: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  fontSize: 'normal' | 'large';
  onToggleFontSize: () => void;
  hideChrome?: boolean;
  children: ReactNode;
}

export function Layout({
  activeTab,
  onNavigate,
  dueRevanchaCount,
  isOnline,
  theme,
  onToggleTheme,
  fontSize,
  onToggleFontSize,
  hideChrome = false,
  children,
}: LayoutProps) {
  if (hideChrome) {
    return (
      <div className={`app-shell ${fontSize === 'large' ? 'font-large' : ''}`}>
        {children}
      </div>
    );
  }

  return (
    <div className={`app-shell ${fontSize === 'large' ? 'font-large' : ''}`}>
      <header className="topbar">
        <div className="topbar__inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => onNavigate('home')}
          >
            <span className="brand-mark" aria-hidden="true">
              <BookOpenCheck size={20} />
            </span>
            <span className="brand-text">
              <strong>{BRAND_CONFIG.appName}</strong>
              <small>Práctica no oficial</small>
            </span>
          </button>

          <nav className="desktop-nav" aria-label="Navegación principal">
            <button
              type="button"
              className={`nav-link ${activeTab === 'home' ? 'nav-link--active' : ''}`}
              onClick={() => onNavigate('home')}
            >
              <Home size={16} />
              <span>Inicio</span>
            </button>
            <button
              type="button"
              className={`nav-link ${activeTab === 'revancha' ? 'nav-link--active' : ''}`}
              onClick={() => onNavigate('revancha')}
            >
              <RefreshCw size={16} />
              <span>Revancha</span>
              {dueRevanchaCount > 0 && (
                <span className="pill-badge pill-badge--danger">{dueRevanchaCount}</span>
              )}
            </button>
            <button
              type="button"
              className={`nav-link ${activeTab === 'history' ? 'nav-link--active' : ''}`}
              onClick={() => onNavigate('history')}
            >
              <History size={16} />
              <span>Historial</span>
            </button>
          </nav>

          <div className="topbar__tools">
            <span
              className={`status-pill ${isOnline ? 'status-pill--online' : 'status-pill--offline'}`}
              title={
                isOnline
                  ? 'Conectado · datos guardados localmente'
                  : 'Sin internet · trabajando 100% offline'
              }
            >
              {isOnline ? <Wifi size={14} /> : <WifiOff size={14} />}
              <span>{isOnline ? 'En línea' : 'Offline'}</span>
            </span>

            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span>{theme === 'dark' ? 'Claro' : 'Oscuro'}</span>
            </button>

            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onToggleFontSize}
              title="Cambiar tamaño de letra"
              aria-label="Cambiar tamaño de letra"
            >
              <Type size={15} />
              <span>{fontSize === 'large' ? 'A-' : 'A+'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">{children}</main>

      <footer className="app-footer">
        <div className="app-footer__inner">
          <p className="app-footer__disclaimer">{BRAND_CONFIG.unofficialNotice}</p>
          <p className="app-footer__meta">
            {BRAND_CONFIG.privacyNotice} · Banco: {BRAND_CONFIG.bankVersion}
          </p>
        </div>
      </footer>

      <nav className="mobile-bottom-nav" aria-label="Navegación móvil">
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'home' ? 'mobile-nav-btn--active' : ''}`}
          onClick={() => onNavigate('home')}
        >
          <Home size={20} />
          <span>Inicio</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'revancha' ? 'mobile-nav-btn--active' : ''}`}
          onClick={() => onNavigate('revancha')}
        >
          <span className="mobile-nav-btn__icon-wrap">
            <RefreshCw size={20} />
            {dueRevanchaCount > 0 && (
              <span className="mobile-nav-badge">{dueRevanchaCount}</span>
            )}
          </span>
          <span>Revancha</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'history' ? 'mobile-nav-btn--active' : ''}`}
          onClick={() => onNavigate('history')}
        >
          <History size={20} />
          <span>Historial</span>
        </button>
      </nav>
    </div>
  );
}
