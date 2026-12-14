import { readFileSync } from 'node:fs';

const copy = JSON.parse(readFileSync(new URL('../lynx-pv-tool/copy/en-GB.json', import.meta.url), 'utf8'));
const shortDisclaimer = 'This is an indicative estimate to help you decide whether to explore solar further. It is not a quote, a design or a guarantee of performance or savings.';
const fullDisclaimer = 'This report gives an indicative, desk-based estimate prepared automatically from the information you entered, open map and postcode data, and solar radiation data from PVGIS (European Commission Joint Research Centre). It does not include a site survey, structural or roof-condition assessment, fire and access review, detailed shading survey, Distribution Network Operator (G98, G99 or G100) assessment, planning review, formal engineering design or performance estimate, or a price. Grid connection is subject to DNO approval under G98, G99 or G100 as applicable. Actual generation and savings will vary with weather, equipment, design, installation, energy use and tariffs. Financial figures use the tariffs you entered at today\'s prices and are not financial advice. Lynx Sustainable Solutions accepts no liability for decisions made using this estimate alone. A Lynx design consultation is needed before any investment decision.';
const nzc = 'PPAs and tenant billing are handled by NZC Solar (a separate company, trading name of NZC Portal Ltd). Lynx Sustainable Solutions covers design, installation and O&M.';

const failures = [];
if (copy.toolName !== 'Solar PV feasibility and design tool') failures.push('tool name');
if (copy.disclaimer.short !== shortDisclaimer) failures.push('short disclaimer');
if (copy.disclaimer.full !== fullDisclaimer) failures.push('full disclaimer');
if (copy.nzc.sentence !== nzc) failures.push('NZC Solar sentence');
if (copy.privacy.sentence !== "We'll use your details to respond to your request and prepare for a design consultation. See our privacy notice for how we handle your data and your rights.") {
  failures.push('privacy sentence');
}
if (!copy.marketing.label.startsWith("I'd like to receive occasional emails from Lynx Sustainable Solutions")) {
  failures.push('marketing sentence');
}

const strings = [];
function walk(node) {
  if (typeof node === 'string') strings.push(node);
  else if (Array.isArray(node)) node.forEach(walk);
  else if (node && typeof node === 'object') Object.values(node).forEach(walk);
}
walk(copy);

const allowedGuarantee = new Set([shortDisclaimer]);
const banned = [
  [/cheap/i, 'cheap'],
  [/bargain/i, 'bargain'],
  [/free money/i, 'free money'],
  [/\bfree\b/i, 'free'],
  [/guaranteed/i, 'guaranteed'],
  [/residential/i, 'residential'],
  [/\bhome\b/i, 'home'],
  [/legally lettable/i, 'legally lettable'],
  [/unlettable/i, 'unlettable'],
  [/deadline/i, 'deadline'],
  [/mandatory/i, 'mandatory'],
  [/solarvis/i, 'solarvis'],
  [/accredit/i, 'accreditation'],
  [/!/, 'exclamation'],
];

for (const value of strings) {
  if (value.includes('!')) failures.push('exclamation: ' + value);
  const scan = allowedGuarantee.has(value) ? value.replace('guarantee', '') : value;
  if (/\bguarantee\b/i.test(scan)) failures.push('guarantee: ' + value);
  for (const [pattern, label] of banned) {
    if (label === 'exclamation' || label === 'guarantee') continue;
    if (pattern.test(value)) failures.push(label + ': ' + value);
  }
  const nzcHits = value.match(/\bNZC\b/g) || [];
  if (nzcHits.length) {
    const allowed = (value.match(/NZC Solar/g) || []).length + (value.match(/NZC Portal/g) || []).length;
    if (allowed !== nzcHits.length) failures.push('NZC shorthand: ' + value);
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('copy lint passed');
