'use client';

import { useEffect, useState } from 'react';
import { Download, LoaderCircle } from 'lucide-react';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    cubiqInstallPrompt?: InstallPrompt;
    cubiqInstalled?: boolean;
  }
}

type InstallNavigator = Navigator & { install?: () => Promise<unknown> };

function browserHint() {
  if (/android/i.test(navigator.userAgent)) {
    return 'In Chrome, tap the menu, then Add to Home screen and Install.';
  }
  if (/Edg\//.test(navigator.userAgent)) {
    return 'In Edge, open the Apps menu and choose Install this site as an app.';
  }
  return 'Open this page in Chrome or Edge and select the install icon in the address bar.';
}

export default function InstallAppButton() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');

  useEffect(() => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios || !window.isSecureContext || window.top !== window) return;

    const standalone = window.matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)');
    const update = () => {
      setHint('');
      setVisible(!standalone.matches && !window.cubiqInstalled);
    };
    update();
    standalone.addEventListener('change', update);
    window.addEventListener('appinstalled', update);
    window.addEventListener('beforeinstallprompt', update);
    return () => {
      standalone.removeEventListener('change', update);
      window.removeEventListener('appinstalled', update);
      window.removeEventListener('beforeinstallprompt', update);
    };
  }, []);

  async function install() {
    if (busy) return;
    const prompt = window.cubiqInstallPrompt;
    const browser = navigator as InstallNavigator;
    setHint('');
    setBusy(true);
    try {
      // Invoke the browser synchronously within the click's user activation.
      if (prompt) {
        window.cubiqInstallPrompt = undefined;
        await prompt.prompt();
        if ((await prompt.userChoice).outcome === 'dismissed') return;
      } else if (typeof browser.install === 'function') {
        await browser.install();
      } else {
        // Browser policy can delay or suppress the programmatic prompt.
        setHint(browserHint());
        return;
      }
      window.cubiqInstalled = true;
      setVisible(false);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setHint(browserHint());
      }
    } finally {
      setBusy(false);
    }
  }

  if (!visible) return null;

  return (
    <div className="install-control">
      <button type="button" className="install-button" onClick={install} disabled={busy}
        onBlur={() => setHint('')} onKeyDown={event => { if (event.key === 'Escape') setHint(''); }}
        title="Install CUBIQ OPS">
        {busy ? <LoaderCircle size={16} aria-hidden className="animate-spin" /> : <Download size={16} aria-hidden />}
        Install
      </button>
      {hint && <p className="install-hint" role="status">{hint}</p>}
    </div>
  );
}
