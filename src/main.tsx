import './styles/main.css';
import { hydrateRoot } from 'react-dom/client';
import { App } from './app';
import { Broken } from './broken';

const locale = document.documentElement.lang === 'fr' ? 'fr' : 'en';

hydrateRoot(
  document.getElementById('shop')!,
  <Broken locale={locale}>
    <App locale={locale} />
  </Broken>,
);

// The shop opens without a connection, once it has been opened with one.
if (import.meta.env.PROD) void navigator.serviceWorker?.register('/sw.js').catch(() => {});
