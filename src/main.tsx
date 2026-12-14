import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

function precacheActiveShellResources(reg: ServiceWorkerRegistration) {
  const sw = reg.active || navigator.serviceWorker.controller;
  if (!sw || typeof performance === 'undefined') return;
  try {
    const urls = performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((name) =>
        name.startsWith(window.location.origin) ||
        name.includes('fonts.googleapis.com') ||
        name.includes('fonts.gstatic.com')
      );
    if (urls.length > 0) {
      sw.postMessage({ type: 'PRECACHE_RUNTIME_URLS', urls });
    }
  } catch {
    // Ignore performance entry read issues
  }
}

// Register Service Worker for offline capability & fast PWA caching
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        registration.update().catch(() => {});
        setTimeout(() => precacheActiveShellResources(registration), 1500);
        console.log('[PWA] Service Worker registered with scope:', registration.scope);
      })
      .catch((error) => {
        console.warn('[PWA] Service Worker registration failed:', error);
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
