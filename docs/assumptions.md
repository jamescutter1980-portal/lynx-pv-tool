# Assumptions and method

Every constant the visitor can see is in `lynx-pv-tool/config/assumptions.json`. The settings screen can override a known key. An override marked confirmed is rejected unless an approver name is saved. A new free-text "default yield" or "default capex" field is not offered.

An output that depends on a null value is hidden or replaced with "Lynx will confirm this at consultation."

## Yield

The server calls PVGIS 5.3 `PVcalc` with `usehorizon=1` and `pvtechchoice=crystSi`, for 1 kWp. The stored answer is scaled to the system size. Losses start from the assumption `pvgis.lossPercent` (14, the PVGIS documentation example, still to be confirmed). The tool does not apply a second loss factor to the response.

On 6 December 2026 a 1 kWp call and a 10 kWp call for the same Warrington point, tilt and direction (loss 14, tilt 35, aspect 0, free-standing) were compared. The 1 kWp annual total was 937.49 kWh. Ten times that is 9,374.90 kWh. The direct 10 kWp call returned 9,374.86 kWh. The largest monthly difference was 0.05 kWh. That is inside the rounding of the PVGIS figures, so the tool caches the 1 kWp answer and scales it. The per-visitor cap on calls that reach PVGIS is unchanged.

Near shading:

* Not assessed uses factor 1 and is labelled "near shading not assessed".
* Little, some and significant have null factors. Choosing one hides annual generation instead of copying a factor from anywhere else.

The recorded Warrington check (lat 53.39, lon −2.59, 1 kWp, loss 14, tilt 35, aspect 0, free-standing, crystSi) is `E_y` 937.49 kWh and `SD_y` 27.94, radiation database PVGIS-SARAH3, 2005–2023. That fixture is a test, not a number shown as a default.

Coordinates sent to PVGIS are rounded to 0.01 degrees, which is also the cache resolution. The screen says so.

## Area and layout

Plan area is the geodesic area of the outline, or the typed area. Sloped area is plan area divided by cos(pitch).

Edge and obstruction setbacks are null. Usable area is not given a number. The copy says no design allowance has been applied yet. Modules are packed only when watt-peak and both dimensions exist. A null gap is zero and is labelled.

## Electricity and money

The visitor types annual kilowatt-hours, or a spend and a unit rate. Nothing is prefilled. Blank export rate is treated as zero and the helper text says to enter a rate only if they have been offered one or already receive one.

Self-consumption uses typical days fitted to the PVGIS monthly totals, not an hourly PVGIS series. The PDF and the source chip say that. Generation outside the stated operating hours is exported. There is no night base load.

A day's generation is a half-cosine from sunrise to sunset. Each month is balanced as two kinds of day in equal number, a bright day and a dull day, either side of the month's average day by `profile.dayToDaySpread` (0.6, still to be confirmed). The month's total stays the PVGIS figure. With that value cleared, every day is the average day and the share used on site reads high. The comparison with an hour-by-hour match is in [self-consumption-check.md](self-consumption-check.md).

Year-1 import saving is self-consumed kilowatt-hours times the visitor's import rate. Export income uses their export rate. Escalation is 0% ("today's prices") and is still marked to be confirmed, so it does not change year 1.

Payback, capex, O&M, inflation, the self-consumption share and the grid carbon factor ship empty in the Costs and payback settings. An empty price is not treated as zero. Generation and the modelled used-on-site split are shown without those settings. Money figures are left out, and the page says "Costs are not yet available." The pounds-per-kWp bands are not sent to the browser. The server works out the cost and returns the result.

A roof area with no typed system size uses `layout.workingKwpPerM2` (0.18, to be confirmed) so generation can be shown. A density saved in the settings replaces it. The page says when the working density is in use.

Money uses that modelled split. The self-consumption percentage in the settings is used only when the modelled split is not available. Where an installed cost is known, the multi-year total takes it off and is labelled a net saving. Where it is not, the total is labelled a gross saving before installation cost.

Panel degradation is prefilled at 0.5% per year and the analysis period at 25 years. Both are labelled as industry assumptions, not Lynx measurements or a warranty. Year 1 is not degraded. Later years reduce generation by that percentage, compound. Price change and operation and maintenance, once entered, are applied to each later year. Simple payback is the indicative cost divided by the year-1 saving and does not include degradation. The cash-flow chart starts at the midpoint of the cost range.

The example file `config/example-costs.json` is loaded only when an administrator clicks "Load example values (not Lynx-approved)". Those numbers are round placeholders.

The carbon setting is the DESNZ greenhouse gas conversion factor for UK electricity generated, in kg CO2e per kWh, with the publication year named. It is empty until someone enters it. The 2025 factor published on 10 June 2025 is 0.177 kg CO2e per kWh and uses 2023 grid data. No tree, car or home equivalent is shown.

## Confidence

The rating is Indicative, Good or Strong from a rubric in the assumptions file (drawn outline, pitch and direction, a real shading factor, a visitor cost). The thresholds are unapproved. The screen says the rating is not a promise of performance. Null the two threshold values to hide it.
