import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Tentar forçar o desbloqueio de orientação no dispositivo via JS API
try {
  if (typeof window !== 'undefined' && window.screen?.orientation) {
    if (typeof (window.screen.orientation as any).unlock === 'function') {
      (window.screen.orientation as any).unlock();
    }
  }
} catch {
  // Ignora caso o navegador não permita unlock direto
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
