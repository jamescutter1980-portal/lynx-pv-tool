import { describe, expect, it } from 'vitest';
import { pvgisAttribution } from './pvgisCredit';

const base = 'Data and calculations based on PVGIS – © European Union, Joint Research Centre';

describe('PVGIS attribution', () => {
  it('uses the official credit and appends the database and the year span', () => {
    expect(pvgisAttribution(base, 'PVGIS-SARAH3', '2005–2023')).toBe(
      'Data and calculations based on PVGIS – © European Union, Joint Research Centre. PVGIS-SARAH3, 2005–2023.',
    );
  });

  it('omits a blank database or year span', () => {
    expect(pvgisAttribution(base, 'PVGIS-SARAH3', '')).toBe(
      'Data and calculations based on PVGIS – © European Union, Joint Research Centre. PVGIS-SARAH3.',
    );
    expect(pvgisAttribution(base, '', '')).toBe(
      'Data and calculations based on PVGIS – © European Union, Joint Research Centre.',
    );
  });
});
