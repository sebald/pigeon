import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { connect } from './bridge';
import { createStage } from './departure';
import { openPigeon } from './pigeon';
import './app.css';

const dark = matchMedia('(prefers-color-scheme: dark)');
const bridge = await connect();
const pigeon = await openPigeon(bridge, createStage());

function applyTheme() {
  const { theme, zoom } = pigeon.get().settings;
  // CSS can't find out how far the app has zoomed, and the window's buttons don't go along, see app.css.
  document.documentElement.style.setProperty('--zoom', String(zoom / 100));
  document.documentElement.classList.toggle(
    'dark',
    theme === 'system' ? dark.matches : theme === 'dark',
  );
}
dark.addEventListener('change', applyTheme);
pigeon.subscribe(applyTheme);
applyTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App pigeon={pigeon} picture={bridge.picture} onSwipe={bridge.onSwipe} />
  </StrictMode>,
);
