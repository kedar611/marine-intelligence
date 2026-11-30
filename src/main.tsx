import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { LocaleProvider, savedLanguage } from './i18n/LocaleProvider';
import { loadCatalog } from './i18n/messages';
import './styles/index.css';
import 'leaflet/dist/leaflet.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Offline app setup failed:', error);
    });
  });
}

async function renderApp() {
  const language = savedLanguage();
  const initial = await loadCatalog(language).then(
    (catalog) => ({ language, catalog }),
    () => ({ language: 'en' as const, catalog: {} }),
  );
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <LocaleProvider initial={initial}><App /></LocaleProvider>
    </React.StrictMode>
  );
}
void renderApp();
