import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ensureSeed } from './db/seed';
import './app/styles.css';

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

ensureSeed()
  .catch((err) => console.error('No se pudo preparar la base de datos', err))
  .finally(render);
