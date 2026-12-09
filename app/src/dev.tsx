import assumptions from '../../lynx-pv-tool/config/assumptions.json';
import copy from '../../lynx-pv-tool/copy/en-GB.json';
import example from '../../lynx-pv-tool/config/example-costs.json';
import type { AssumptionsFile } from '../../core/src/assumptions';
import type { PublicConfig } from './api';
import type { Economics } from './money';
import type { CopyTree } from './i18n';

const params = new URLSearchParams(window.location.search);
const exampleOn = params.has('example');
const demoOn = params.has('demo');
const exampleEconomics: Economics | undefined = exampleOn
  ? {
      example: true,
      kwpPerM2: example.kwpPerM2,
      importPence: example.importPence,
      exportPence: example.exportPence,
      selfPercent: null,
      inflationPercent: example.inflationPercent,
      omPerKwp: example.omPerKwp,
      degradationPercent: example.degradationPercent,
      years: example.analysisYears,
      carbonKgPerKwh: example.carbonKgPerKwh,
      carbonSource: example.carbonSource,
      carbonYear: example.carbonYear,
      bands: [],
    }
  : undefined;

const config: PublicConfig = {
  restUrl: '/wp-json/lynx-pv-tool/v1/',
  nonce: 'dev',
  nonceHeader: 'X-WP-Nonce',
  pluginVersion: '0.6.2',
  assumptionsVersion: assumptions.version,
  copyVersion: copy.version,
  privacyNoticeUrl: 'https://lynxsustainablesolutions.co.uk/privacy/',
  privacyNoticeVersion: '',
  consultationUrl: '',
  contactPath: '/contact/',
  toolTitle: copy.toolName,
  flags: {
    showPayback: exampleOn,
    showCarbon: exampleOn,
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
  logos: {
    style: 'title-case',
    onLight: '/logos/lss-logo-full-dark.png',
    onDark: '/logos/lss-logo-full-white.png',
    mark: '/logos/lss-logo-mark-dark.png',
    alt: 'Lynx Sustainable Solutions',
  },
  assumptions: assumptions as AssumptionsFile,
  copy: copy as CopyTree,
  economics: exampleEconomics,
  demoMode: demoOn,
};

window.LynxPvTool = config;
await import('./main');
