import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@xyflow/react/dist/style.css';
import './styles/index.css';
import { getLocale } from './i18n';
import { loadSiteText } from './i18n/site';

const locale = getLocale();
document.documentElement.lang = locale;
// The dictionary first: modules of the app translate their constants as they load. If it cannot be
// loaded, the site is shown in English.
await loadSiteText(locale).catch(() => { document.documentElement.lang = 'en'; });
const { default: App } = await import('./App');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
