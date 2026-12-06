import assumptions from '../../lynx-pv-tool/config/assumptions.json';
import copy from '../../lynx-pv-tool/copy/en-GB.json';
import type { AssumptionsFile } from '../../core/src/assumptions';
import type { PublicConfig } from './api';
import type { CopyTree } from './i18n';

const config: PublicConfig = {
  restUrl: '/wp-json/lynx-pv-tool/v1/',
  nonce: 'dev',
  nonceHeader: 'X-WP-Nonce',
  pluginVersion: '0.2.0',
  assumptionsVersion: assumptions.version,
  copyVersion: copy.version,
  privacyNoticeUrl: 'https://lynxsustainablesolutions.co.uk/privacy/',
  privacyNoticeVersion: '',
  consultationUrl: '',
  contactPath: '/contact/',
  toolTitle: copy.toolName,
  flags: {
    showPayback: false,
    showCarbon: false,
    pdfRequiresLead: true,
    includeAgricultural: true,
    markTbc: true,
  },
  contact: {},
  mapStyleUrl: '',
  wordingHashes: { privacy: 'dev', marketing: 'dev', nzc: 'dev' },
  fonts: {
    regular: '/fonts/comfortaa-400.ttf',
    semibold: '/fonts/comfortaa-600.ttf',
    bold: '/fonts/comfortaa-700.ttf',
  },
  assumptions: assumptions as AssumptionsFile,
  copy: copy as CopyTree,
};

window.LynxPvTool = config;
await import('./main');
