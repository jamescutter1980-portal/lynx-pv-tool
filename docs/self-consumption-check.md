# Self-consumption check

The tool no longer uses this day-by-day comparison for the figures a visitor sees. N. Kennedy, 14 December 2026, set a fixed export share of 10 percent (`profile.exportShare`). The notes below record the earlier comparison.

## Earlier comparison

The comparison below matched typical days against the hours a visitor entered. It did not use an hourly PVGIS series.

This note records how that split compares with an hour-by-hour match, and why the method changed on 5 December 2026.

## What changed

1. **The day's generation runs from sunrise to sunset.** It was a cosine squeezed into the middle half of daylight, so a June day at Warrington had 8 hours of generation where there are about 16. That put too much generation into midday and too much of it into export.
2. **Bright and dull days are balanced separately.** Half the days of a month are taken at 1.6 times the month's average day and half at 0.4 times it. The month's total is still the PVGIS figure. The 0.6 is `profile.dayToDaySpread` in `assumptions.json`, status to be confirmed.

The second change is needed because of the first. Days are not alike: a bright day exports what the building cannot use, and a dull day generates less than the building wants. One average day hides both, so it reads high. The old curve read low for a different reason, and the two errors partly cancelled.

## The reference

118 cases, each one building and one array, produced on 5 December 2026 with the NZC AI engine's quick estimate. That engine matches generation against load in every hour of the PVGIS 5.2 hourly record for 2016 to 2020 (PVGIS-SARAH2) and averages the five years. System losses are 11%.

| | |
| --- | --- |
| Sites and facings | Warrington south at 10°, London south at 30°, Glasgow south at 10°, Cardiff flat with east-west pairs, Warrington west at 20° |
| Array sizes | 50, 100, 270, 500 and 1,000 kWp |
| Electricity use | 420,000 kWh a year, alike in every season |
| Patterns with some use outside the stated hours (58 cases) | 08:00 to 18:00 on 5 days, other hours at 15% of the daytime rate, weekends at 20% of a weekday; 08:00 to 18:00 on 7 days, other hours at 25%; 08:00 to 18:00 on 7 days, other hours at 85% |
| Patterns with no use outside the stated hours (60 cases) | 08:00 to 18:00 on 5 days; 08:00 to 18:00 on 7 days; 06:00 to 22:00 on 5 days with weekends at 20% |

The tool ships with no use outside the stated hours, so the second group is the one a visitor gets today.

The typical-day method was given the same monthly generation totals as the reference. The comparison is of the split only, not of the yield.

## Result

The figure is the share of generation used on site from the typical-day method, minus the same share from the hour-by-hour match, in percentage points. A minus sign means the tool reads low.

| Version | All 118 cases | Some use outside hours (58) | No use outside hours (60) |
| --- | --- | --- | --- |
| As first written | average −6.9, worst −16.9 | average −8.5, worst −16.9 | average −5.3, worst −15.3 |
| Sunrise to sunset, every day alike | average +4.9, worst +16.2 | average +6.2, worst +16.2 | average +3.7, worst +13.6 |
| Sunrise to sunset, spread 0.6 (shipped) | average −0.7, typical size 2.0, worst −6.9 | average +0.3, typical size 1.6, worst +4.3 | average −1.8, typical size 2.4, worst −6.9 |

"Typical size" is the average of the differences with their signs removed.

The same comparison on the year-1 saving, at 26p import and 8p export:

| Version | Average | Typical size | Worst |
| --- | --- | --- | --- |
| As first written | −7.5% | 8.5% | −16.3% |
| Sunrise to sunset, every day alike | +5.1% | 5.9% | +15.2% |
| Sunrise to sunset, spread 0.6 (shipped) | −0.4% | 1.9% | +5.7% |

Other spreads on all 118 cases: 0.5 gives an average of +1.1 points (worst +8.4), 0.55 gives +0.2 (worst −6.6), 0.65 gives −1.8 (worst −8.4). 0.6 has the smallest typical size and leans low, not high, for the pattern the tool ships with.

## How to read it

* Correcting the curve on its own would have turned a figure that read low into one that read high. For a public estimate that is the worse direction, so the two changes belong together.
* 0.6 is fitted to this reference. It is not a measurement and nobody at Lynx has approved it. Clearing the value in **Assumptions and flags** returns to every day alike, which reads high.
* The summer and winter day charts still show the month's average day.
* When a fixed self-consumption percentage is entered in **Costs and payback**, the money figures use that percentage and not this split. That was already the case and has not changed.

## Limits

* The reference is a model too. Its load is synthetic and alike in every season. No metered half-hourly data was used.
* The reference uses the PVGIS 5.2 hourly record for 2016 to 2020. The tool's yield comes from PVGIS 5.3 `PVcalc` (PVGIS-SARAH3, 2005 to 2023). The check gives the method the reference's own monthly totals, so it does not test the yield.
* The reference works in UK clock time, summer time included. The typical day puts solar noon at 12:00 all year.
* Not covered: seasonal use, a split east and west pitched roof, sites outside Great Britain, and arrays smaller than 50 kWp.
* The worst single case reads 6.9 points low: 270 kWp on a flat roof at Cardiff against 7-day use.

## Running it again

`npm test` runs the check. It is the test "stays close to an hour-by-hour match across UK sites, facings and operating patterns" in `core/test/core.test.ts`, and it reads `core/test/fixtures/hourly-match-reference.json`. The test fails if the shipped spread moves the average more than 1.5 points from the reference or any case more than 8.

The reference answers were produced outside this repository. A new reference means running the same cases through an hour-by-hour model again and replacing the fixture.
