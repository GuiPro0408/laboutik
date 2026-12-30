import { renderToString } from 'react-dom/server';
import { App } from './app';
import { Broken } from './broken';
import type { Locale } from './lib/days';

export const render = (locale: Locale) =>
  renderToString(
    <Broken locale={locale}>
      <App locale={locale} />
    </Broken>,
  );
