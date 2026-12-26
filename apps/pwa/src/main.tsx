import '@fontsource-variable/cinzel/wght.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Applicazione } from './applicazione';
import { App } from './presentazione/App';
import './presentazione/stile.css';

const applicazione = new Applicazione();
if (new URLSearchParams(location.search).has('demo') && applicazione.simulazioneAmmessa) applicazione.avviaGiro();
void applicazione.avvia();
if (import.meta.env.PROD) void navigator.serviceWorker?.register('/sw.js');

createRoot(document.getElementById('radice')!).render(
  <StrictMode>
    <App applicazione={applicazione} />
  </StrictMode>,
);
