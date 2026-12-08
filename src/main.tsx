import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { UpdatePrompt } from './app/UpdatePrompt';
import { ensureSeed } from './db/seed';
import './app/styles/index.css';

// Pide al navegador que no borre IndexedDB cuando falte espacio.
void navigator.storage?.persist?.().catch(() => false);

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      <UpdatePrompt />
    </StrictMode>,
  );
}

ensureSeed()
  .catch((err) => console.error('No se pudo preparar la base de datos', err))
  .finally(render);
