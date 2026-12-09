import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
// Registers Var UI's recipes + default theme and the app's TypeStyles. In dev they inject at
// runtime; `vite build` extracts them into typestyles.css (linked from index.html).
import './typestyles-entry';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
