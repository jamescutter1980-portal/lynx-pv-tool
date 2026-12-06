import { render } from 'preact';
import { App } from './app';
import type { PublicConfig } from './api';
import './styles.css';

declare global {
  interface Window {
    LynxPvTool?: PublicConfig;
  }
}

const root = document.querySelector<HTMLElement>('#lss-pvf-root');
if (root && window.LynxPvTool && root.dataset.mounted !== '1') {
  root.dataset.mounted = '1';
  root.querySelector('.lss-pvf-noscript')?.remove();
  render(<App config={window.LynxPvTool} hero={root.dataset.hero === 'true'} title={root.dataset.title ?? ''} />, root);
}
