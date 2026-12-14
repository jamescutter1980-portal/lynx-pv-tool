import { describe, expect, it } from 'vitest';
import {
  buildEnquiryFigures,
  enquirySubmission,
  mergeJourney,
  rateSource,
  showUsageNudge,
  sourceSentence,
  visibleJourney,
  visibleSources,
} from './enquiry';

describe('enquiry figures', () => {
  const figures = buildEnquiryFigures({
    postcode: ' WA1 1RW ',
    area: ' Warrington ',
    roofType: 'Pitched roof, tile',
    kwp: 18,
    annualGenerationKwh: 16382,
    annualUseKwh: 16382,
    year1Saving: '£3,261',
    costRange: '£12,960 to £15,840',
    batteryShown: true,
    batteryOn: true,
    batteryKwh: 20,
    batteryOffLabel: 'No battery',
    profile: 'Weekday operations',
    shading: 'None',
  });

  it('maps the result into the enquiry and leaves out address and contact fields', () => {
    expect(figures.postcode).toBe('WA1 1RW');
    expect(figures.area).toBe('Warrington');
    expect(figures.roofType).toBe('Pitched roof, tile');
    expect(figures.kwp).toBe('18.0 kWp');
    expect(figures.annualGeneration).toBe('16,382 kWh');
    expect(figures.annualUse).toBe('16,382 kWh');
    expect(figures.year1Saving).toBe('£3,261');
    expect(figures.costRange).toBe('£12,960 to £15,840');
    expect(figures.battery).toBe('20 kWh');
    expect(figures.showBattery).toBe(true);
    expect(Object.keys(enquirySubmission('/tool/', figures).body.enquiry)).toEqual([
      'postcode',
      'area',
      'roofType',
      'kwp',
      'annualGeneration',
      'annualUse',
      'year1Saving',
      'costRange',
      'battery',
      'profile',
      'shading',
    ]);
  });

  it('keeps the figures in the POST body and out of the URL', () => {
    const request = enquirySubmission('/solar-tool/?already=1#results', figures);
    expect(request.url).toBe('/solar-tool/');
    expect(request.url.includes('?')).toBe(false);
    expect(request.url).not.toContain('WA1');
    expect(request.url).not.toContain('Warrington');
    expect(request.url).not.toContain('16382');
    expect(request.body.enquiry.postcode).toBe('WA1 1RW');
    expect(request.body.enquiry.costRange).toBe('£12,960 to £15,840');
    const leaked = new URLSearchParams({
      postcode: figures.postcode,
      area: figures.area,
      email: 'ada@example.com',
    }).toString();
    expect(request.url).not.toContain(leaked);
    expect(JSON.stringify(request.body)).not.toContain('ada@example.com');
  });

  it('omits the battery line when the battery choice is not on screen', () => {
    const solarOnly = buildEnquiryFigures({
      postcode: 'WA1 1RW',
      area: 'Warrington',
      roofType: 'Flat roof, membrane',
      kwp: 10,
      annualGenerationKwh: 9000,
      annualUseKwh: 9000,
      year1Saving: '',
      costRange: '',
      batteryShown: false,
      batteryOn: true,
      batteryKwh: 20,
      batteryOffLabel: 'No battery',
      profile: '7-day operations',
      shading: 'Partial',
    });
    expect(solarOnly.battery).toBe('');
    expect(solarOnly.profile).toBe('7-day operations');
    expect(solarOnly.showBattery).toBe(false);
    expect(enquirySubmission('/tool/', solarOnly).body.enquiry.battery).toBe('');
    const off = buildEnquiryFigures({
      postcode: 'WA1 1RW',
      area: '',
      roofType: 'Pitched roof, slate',
      kwp: null,
      annualGenerationKwh: null,
      annualUseKwh: null,
      year1Saving: '',
      costRange: '',
      batteryShown: true,
      batteryOn: false,
      batteryKwh: 20,
      batteryOffLabel: 'No battery',
      profile: '',
      shading: 'None',
    });
    expect(off.battery).toBe('No battery');
    expect(off.kwp).toBe('');
    expect(off.area).toBe('');
  });
});

describe('usage nudge', () => {
  it('shows while annual use is blank and assumed, and hides once a value is entered', () => {
    expect(showUsageNudge('', true)).toBe(true);
    expect(showUsageNudge('   ', true)).toBe(true);
    expect(showUsageNudge('20000', true)).toBe(false);
    expect(showUsageNudge('', false)).toBe(false);
    expect(showUsageNudge('20000', false)).toBe(false);
  });
});

describe('timeline and assumption dates', () => {
  const shipped = {
    survey: { title: 'Site survey', sentence: 'A visit to record the roof, access and the surroundings.' },
    structure: { title: 'Structural assessment', sentence: 'A check of whether the roof structure can carry the array.' },
    halfhourly: { title: 'Half-hourly data analysis', sentence: 'A review of half-hourly electricity data for how the site uses power.' },
    proposal: { title: 'Proposal', sentence: 'A written proposal for this site, covering the design and the price.' },
    grid: { title: 'Grid (DNO) application', sentence: 'An application to the distribution network operator for a grid connection.' },
    install: { title: 'Installation and commissioning', sentence: 'The array is fitted and commissioned after the earlier steps.' },
  };

  it('hides a blank timing and shows one that has been saved', () => {
    const steps = visibleJourney(mergeJourney(shipped, [
      { id: 'survey', sentence: '', timing: '   ' },
      { id: 'grid', sentence: 'An application to the distribution network operator for a grid connection.', timing: ' After the survey ' },
    ]));
    expect(steps).toHaveLength(6);
    expect(steps[0].timing).toBeNull();
    expect(steps[0].sentence).toBe(shipped.survey.sentence);
    expect(steps.find((step) => step.id === 'grid')?.timing).toBe('After the survey');
    expect(steps.every((step) => step.sentence !== '')).toBe(true);
  });

  it('hides a blank last-checked date and keeps the source', () => {
    const rows = visibleSources([
      { id: 'cost', label: 'Indicative cost per kWp by roof type', source: 'Lynx Sustainable Solutions indicative pricing', checked: '  ' },
      { id: 'rates', label: 'Import and export rates', source: 'Default rates', checked: '' },
      { id: 'carbon', label: 'Grid carbon factor', source: 'DESNZ 2025', checked: ' 10 June 2025 ' },
      { id: 'pvgis', label: 'PVGIS yield', source: 'Data and calculations based on PVGIS – © European Union, Joint Research Centre. PVGIS-SARAH3', checked: '' },
      { id: 'empty', label: 'Battery price', source: '   ', checked: '10 June 2025' },
    ]);
    expect(rows.map((row) => row.id)).toEqual(['cost', 'rates', 'carbon', 'pvgis']);
    expect(rows[0].checked).toBeNull();
    expect(rows[1].checked).toBeNull();
    expect(rows[2].checked).toBe('10 June 2025');
    expect(sourceSentence(rows[0], (date) => `Last checked ${date}`)).toBe(
      'Indicative cost per kWp by roof type: Lynx Sustainable Solutions indicative pricing',
    );
    expect(sourceSentence(rows[2], (date) => `Last checked ${date}`)).toBe(
      'Grid carbon factor: DESNZ 2025. Last checked 10 June 2025',
    );
    expect(sourceSentence(rows[0], (date) => `Last checked ${date}`)).not.toContain('Last checked');
  });

  it('calls unchanged rates default and a changed rate visitor-entered', () => {
    expect(rateSource('28', '9', '28', '9', 'Entered for this result', 'Default rates')).toBe('Default rates');
    expect(rateSource('', '', '28', '9', 'Entered for this result', 'Default rates')).toBe('Default rates');
    expect(rateSource('32', '9', '28', '9', 'Entered for this result', 'Default rates')).toBe('Entered for this result');
  });
});
