/** @vitest-environment happy-dom */
import { h, render } from 'preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import assumptionsFile from '../../lynx-pv-tool/config/assumptions.json';
import copyFile from '../../lynx-pv-tool/copy/en-GB.json';
import type { AssumptionsFile } from '../../core/src/assumptions';
import { App, assumptionSentences } from './app';
import { emptyPlane, focusTargetForError, initialState, planePitchDefault } from './state';
import type { PublicConfig } from './api';
import type { CopyTree } from './i18n';

const assumptions = assumptionsFile as AssumptionsFile;
const copy = copyFile as CopyTree & { toolName: string; version: string };

function config(): PublicConfig {
  return {
    restUrl: '/wp-json/lynx-pv-tool/v1/',
    nonce: 'test',
    nonceHeader: 'X-WP-Nonce',
    pluginVersion: '0.8.1',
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
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    document.body.innerHTML = '';
    sessionStorage.clear();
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
    expect(text).toContain('Carbon appears once a roof area is entered.');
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

  it('starts each roof at 35 degrees and south, and keeps 35 when no flat-roof tilt is set', () => {
    const plane = emptyPlane('plane-1');
    expect(plane.pitch).toBe('35');
    expect(plane.orientation).toBe('180');
    expect(planePitchDefault(null, 'flat_membrane')).toBe('35');
    expect(planePitchDefault(null, 'pitched_tile')).toBe('35');
    expect(planePitchDefault(12, 'flat_membrane')).toBe('12');
    expect(focusTargetForError('hours')).toBe('start');
    expect(focusTargetForError('pin')).toBe('pin-confirm');
    sessionStorage.setItem('lss-pvf-draft-v1', JSON.stringify({
      ...initialState(),
      step: 2,
      planes: [{ ...emptyPlane('plane-1'), pitch: '', orientation: '', typedArea: '100', mount: 'pitched_tile' }],
    }));
    const root = document.createElement('div');
    document.body.append(root);
    render(h(App, { config: config(), hero: false, title: '' }), root);
    expect((root.querySelector('#pitch-0') as HTMLInputElement).value).toBe('35');
    expect((root.querySelector('#orientation-0') as HTMLInputElement).value).toBe('180');
    expect(root.textContent).toContain('These are starting values');
  });

  it('shows one enquiry button beside Back on the results step', () => {
    sessionStorage.setItem('lss-pvf-draft-v1', JSON.stringify({
      ...initialState(),
      step: 5,
      postcode: 'WA1 1RW',
      lat: 53.39,
      lon: -2.59,
      country: 'England',
      adminDistrict: 'Warrington',
      siteType: 'warehouse',
      pinConfirmed: true,
      planes: [{ ...emptyPlane('plane-1'), typedArea: '100', mount: 'pitched_tile' }],
      ppaNeeded: 'no',
    }));
    const root = document.createElement('div');
    document.body.append(root);
    render(h(App, { config: config(), hero: false, title: '' }), root);
    const quotes = [...root.querySelectorAll('button')].filter((button) => button.textContent?.includes('Request a design consultation'));
    expect(quotes).toHaveLength(1);
    expect(quotes[0].closest('.lss-pvf-actions')).not.toBeNull();
    expect(root.querySelector('.lss-pvf-enquiry-cta')).toBeNull();
    const info = root.querySelector('.lss-pvf-results .lss-pvf-source button');
    expect(info?.textContent).toContain('i');
    expect(info?.textContent).toContain('System size');
    expect(info?.getAttribute('aria-expanded')).toBe('false');
  });

  it('scrolls the first invalid field into view and focuses it when Next is blocked', async () => {
    const scrolled: string[] = [];
    HTMLElement.prototype.scrollIntoView = function scrollIntoView() {
      scrolled.push((this as HTMLElement).id);
    };
    const root = document.createElement('div');
    document.body.append(root);
    render(h(App, { config: config(), hero: false, title: '' }), root);
    const start = [...root.querySelectorAll('button')].find((button) => button.textContent === 'Start');
    start?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const next = [...root.querySelectorAll('button')].find((button) => button.textContent === 'Next');
    next?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    const summary = root.querySelector('#lss-pvf-errors');
    expect(summary?.getAttribute('role')).toBe('alert');
    expect(summary?.textContent).toContain('Enter a full UK postcode.');
    expect(summary?.querySelector('a')?.getAttribute('href')).toBe('#postcode');
    expect(document.activeElement?.id).toBe('postcode');
    expect((root.querySelector('#postcode') as HTMLInputElement).getAttribute('aria-invalid')).toBe('true');
    expect((root.querySelector('#postcode') as HTMLInputElement).getAttribute('aria-describedby')).toContain('postcode-error');
    expect(scrolled).toContain('postcode');
  });
});
