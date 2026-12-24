import './styles/main.css';
import { ArcadeApp } from './ui/arcadeApp.ts';

const mount = document.getElementById('app');
if (mount) {
  new ArcadeApp(mount);
}

if (import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Fail gracefully when SW is disabled or unavailable
    });
  });
}
