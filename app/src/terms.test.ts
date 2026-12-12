/** @vitest-environment happy-dom */
import { h, render } from 'preact';
import { describe, expect, it } from 'vitest';
import { App } from './app';
import type { PublicConfig } from './api';
import assumptionsFile from '../../lynx-pv-tool/config/assumptions.json';
import copyFile from '../../lynx-pv-tool/copy/en-GB.json';
import type { AssumptionsFile } from '../../core/src/assumptions';
import type { CopyTree } from './i18n';
import { termsHref } from './terms';

const assumptions = assumptionsFile as AssumptionsFile;
const copy = copyFile as CopyTree;

function config(termsOfUseUrl = ''): PublicConfig {
  return {
    restUrl: '/wp-json/lynx-pv-tool/v1/',
    nonce: 'test',
    nonceHeader: 'X-WP-Nonce',
    pluginVersion: '0.7.3',
    assumptionsVersion: assumptions.version,
    copyVersion: copy.version as string,
    privacyNoticeUrl: 'https://lynxsustainablesolutions.co.uk/privacy/',
    privacyNoticeVersion: '',
    termsOfUseUrl,
    consultationUrl: '',
    contactPath: '/contact/',
    toolTitle: 'Solar PV feasibility and design tool',
    flags: { showPayback: false, showCarbon: false, pdfRequiresLead: true, includeAgricultural: true, markTbc: false },
    contact: {},
    mapStyleUrl: '',
    wordingHashes: { privacy: 'a', marketing: 'b', nzc: 'c' },
    fonts: { regular: '/font.ttf', semibold: '/font.ttf', bold: '/font.ttf' },
    assumptions,
    copy,
  };
}

describe('terms of use link', () => {
  it('omits a blank URL and keeps a saved one', () => {
    expect(termsHref('')).toBeNull();
    expect(termsHref('   ')).toBeNull();
    expect(termsHref(undefined)).toBeNull();
    expect(termsHref(' https://lynxsustainablesolutions.co.uk/terms/ ')).toBe('https://lynxsustainablesolutions.co.uk/terms/');
  });

  it('hides the footer link until a URL is set, then places it beside the privacy notice', () => {
    const empty = document.createElement('div');
    render(h(App, { config: config(''), hero: false, title: '' }), empty);
    expect(empty.textContent).not.toContain('Terms of use');
    expect(empty.querySelector('a[href="https://lynxsustainablesolutions.co.uk/privacy/"]')).not.toBeNull();

    const filled = document.createElement('div');
    render(h(App, { config: config('https://lynxsustainablesolutions.co.uk/terms/'), hero: false, title: '' }), filled);
    const footer = filled.querySelector('.lss-pvf-footer');
    const terms = footer?.querySelector('a[href="https://lynxsustainablesolutions.co.uk/terms/"]');
    const privacy = footer?.querySelector('a[href="https://lynxsustainablesolutions.co.uk/privacy/"]');
    expect(terms?.textContent).toBe('Terms of use');
    expect(privacy?.parentElement).toBe(terms?.parentElement);
    empty.remove();
    filled.remove();
  });

  it('shows the terms link beside the privacy notice on the enquiry when a URL is set', () => {
    sessionStorage.setItem('lss-pvf-draft-v1', JSON.stringify({
      step: 6,
      planes: [{ id: 'plane-1', mode: 'type', typedArea: '10', mount: 'pitched_tile', pitch: '35', orientation: '180', shading: 'not_assessed', vertices: [], outlineClosed: false }],
    }));
    const root = document.createElement('div');
    document.body.append(root);
    render(h(App, { config: config('https://lynxsustainablesolutions.co.uk/terms/'), hero: false, title: '' }), root);
    const enquiry = root.querySelector('#lss-pvf-enquiry')?.closest('section');
    const terms = enquiry?.querySelector('a[href="https://lynxsustainablesolutions.co.uk/terms/"]');
    const privacy = enquiry?.querySelector('a[href="https://lynxsustainablesolutions.co.uk/privacy/"]');
    expect(terms?.textContent).toBe('Terms of use');
    expect(privacy?.parentElement).toBe(terms?.parentElement);
    root.remove();
    sessionStorage.clear();
  });
});
