import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import Entrada from './Entrada.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Entrada />
  </StrictMode>,
);
