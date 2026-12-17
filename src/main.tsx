import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const isAiStudioDevProxy = window.location.hostname.startsWith('ais-dev-');
  if (!isAiStudioDevProxy) {
    const swUrl = import.meta.env.DEV ? '/dev-sw.js?dev-sw' : '/sw.js';
    fetch(swUrl, {
      method: 'GET',
      redirect: 'manual',
      credentials: 'same-origin',
    })
      .then((res) => {
        if (
          res.type === 'opaqueredirect' ||
          (res.status >= 300 && res.status < 400) ||
          !res.ok
        ) {
          return;
        }
        registerSW({
          immediate: true,
          onRegisterError() {
            // Ignore SW registration errors in restricted iframe environments
          },
        });
      })
      .catch(() => {
        // Ignore probe network errors
      });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
