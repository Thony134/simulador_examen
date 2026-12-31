import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isWebkit = /WebKit/.test(ua);
  const isCriOS = /CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isWebkit && !isCriOS;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

export function InstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(() => isStandaloneMode());

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (installed || dismissed) return null;

  const ios = isIosSafari();
  if (!deferredPrompt && !ios) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
    } else if (ios) {
      setShowIosHelp((v) => !v);
    }
  };

  return (
    <div className="install-banner" role="region" aria-label="Instalar aplicación">
      <div className="install-banner__content">
        <Smartphone size={20} className="install-banner__icon" />
        <div>
          <strong>Instala el simulador en tu pantalla de inicio</strong>
          <p>Ábrelo como app en iPhone, Android o PC y practica incluso sin internet.</p>
        </div>
      </div>

      <div className="install-banner__actions">
        <button type="button" className="btn btn--primary btn--sm" onClick={handleInstallClick}>
          {ios ? <Share size={15} /> : <Download size={15} />}
          <span>{ios ? 'Cómo instalar en iPhone' : 'Instalar app'}</span>
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--icon"
          onClick={() => setDismissed(true)}
          aria-label="Ocultar aviso de instalación"
        >
          <X size={16} />
        </button>
      </div>

      {showIosHelp && (
        <div className="install-banner__ios">
          En Safari de iPhone/iPad: toca el botón <strong>Compartir</strong> (cuadro con flecha
          hacia arriba) y elige <strong>«Añadir a pantalla de inicio»</strong>.
        </div>
      )}
    </div>
  );
}
