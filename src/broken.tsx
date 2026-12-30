import { Component, type ReactNode } from 'react';
import type { Locale } from './lib/days';
import { forget, openStore } from './lib/storage';
import { texts } from './lib/texts';

/** Whatever breaks, the visitor gets a sentence and a way out, never a blank page. */
export class Broken extends Component<{ locale: Locale; children: ReactNode }, { isBroken: boolean }> {
  override state = { isBroken: false };

  static getDerivedStateFromError() {
    return { isBroken: true };
  }

  override render() {
    if (!this.state.isBroken) return this.props.children;
    const { sorry, reload, reset } = texts[this.props.locale].broken;
    return (
      <main className="broken">
        <h1>{sorry}</h1>
        <button type="button" className="button" onClick={() => window.location.reload()}>
          {reload}
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            forget(openStore());
            window.location.reload();
          }}
        >
          {reset}
        </button>
      </main>
    );
  }
}
