/** @vitest-environment happy-dom */
import { h, render } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import assumptionsFile from '../../lynx-pv-tool/config/assumptions.json';
import copyFile from '../../lynx-pv-tool/copy/en-GB.json';
import type { AssumptionsFile } from '../../core/src/assumptions';
import { App, assumptionSentences } from './app';
import type { PublicConfig } from './api';
import type { CopyTree } from './i18n';

const assumptions = assumptionsFile as AssumptionsFile;
const copy = copyFile as CopyTree & { toolName: string; version: string };

function config(): PublicConfig {
  return {
    restUrl: '/wp-json/lynx-pv-tool/v1/',
    nonce: 'test',
    nonceHeader: 'X-WP-Nonce',
    pluginVersion: '0.3.0',
    assumptionsVersion: assumptions.version,
    copyVersion: copy.version,
    privacyNoticeUrl: 'https://lynxsustainablesolutions.co.uk/privacy/',
    privacyNoticeVersion: '',
    consultationUrl: '',
    contactPath: '/contact/',
    toolTitle: copy.toolName,
    flags: { showPayback: false, showCarbon: false, pdfRequiresLead: true, includeAgricultural: true, markTbc: false },
    contact: {},
    mapStyleUrl: '',
    wordingHashes: { privacy: 'a', marketing: 'b', nzc: 'c' },
    fonts: { regular: '/font.ttf', semibold: '/font.ttf', bold: '/font.ttf' },
    assumptions,
    copy,
    logos: {
      style: 'title-case',
      onLight: '/logos/lss-logo-full-dark.png',
      onDark: '/logos/lss-logo-full-white.png',
      mark: '/logos/lss-logo-mark-dark.png',
      alt: 'Lynx Sustainable Solutions',
    },
  };
}

describe('tool shell', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('shows the commercial tool and hides payback, carbon numbers and contact lines', () => {
    const root = document.createElement('div');
    document.body.append(root);
    render(h(App, { config: config(), hero: true, title: '' }), root);
    const text = root.textContent ?? '';
    expect(text).toContain('Solar PV feasibility and design tool');
    expect(text).toContain('Lynx Sustainable Solutions');
    expect(text).toContain('commercial buildings');
    expect(text.toLowerCase()).not.toContain('residential');
    expect(text.toLowerCase()).not.toContain('home');
    expect(text).toContain('Your indicative costs will be confirmed by a member of our team.');
    expect(text).toContain('Your indicative carbon saving will be confirmed by a member of our team.');
    expect(root.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(root.querySelector('input[type="checkbox"]')).toBeNull();
    const dark = root.querySelectorAll('img.lss-pvf-logo-on-dark');
    expect(dark).toHaveLength(1);
    expect(dark[0].getAttribute('src')).toContain('lss-logo-full-white.png');
    expect(dark[0].getAttribute('alt')).toBe('Lynx Sustainable Solutions');
    expect(root.querySelector('.lss-pvf-card img')).toBeNull();
    expect(root.querySelector('.lss-pvf-results img')).toBeNull();
    expect(root.querySelector('img.lss-pvf-logo-mark')?.getAttribute('alt')).toBe('');
  });

  it('writes assumptions as sentences and never as config keys', () => {
    const lines = assumptionSentences(assumptions, copy);
    expect(lines.join('\n')).toContain('System losses: 14% (PVGIS standard, to be confirmed by Lynx)');
    expect(lines.join('\n')).toContain('to be confirmed by Lynx');
    expect(lines.join('\n')).not.toMatch(/pvgis\.lossPercent|module\.wattPeak|mounting\.pitched/);
  });
});
