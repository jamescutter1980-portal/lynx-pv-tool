# Open for Matt Shaw

Nothing below has been guessed. Each one is still a setting, an empty assumption, or an explicit to-be-confirmed state.

James Cutter confirmed on 2 December 2026 that this tool is commercial only. There is no residential mode.

## Decisions the plugin path needs

1. **Public name.** The working name is "Solar PV feasibility and design tool", in `copy/en-GB.json` and in the settings title field.
2. **Who installs and maintains it.** Not confirmed. The install notes are written for the site manager.
3. **Staging access.** Not available in this build. The plugin was not installed on lynxsustainablesolutions.co.uk.
4. **URL and the existing calculator (PVF-Q3).** Not chosen. This plugin does not change `/price-calculator/`.
5. **Leads and published contact details (PVF-Q4, PVF-Q5).** Email, or email plus a signed webhook. Public email, public phone and the notification inbox start empty.

## PVF-Q list

| # | Status in this build |
| --- | --- |
| PVF-Q1 | Commercial only. Agricultural stays in the site-type list until PVF-Q1b is answered. The settings screen can hide it. |
| PVF-Q2 | Carports and ground-mount are not in the tool. |
| PVF-Q3 | URL not chosen. No redirect. |
| PVF-Q4 | Email, plus a webhook stub. HubSpot and solarVis are not connected. |
| PVF-Q5 | Inbox, public email and public phone are empty. Blank lines are hidden. |
| PVF-Q6 | No response-time promise. |
| PVF-Q7 | PDF requires the consultation form. The setting can turn that off. No visitor confirmation email. |
| PVF-Q8 | Payback settings exist and ship empty. Nothing is shown as a Lynx price until the fields are filled. |
| PVF-Q9 | Capex bands exist for four size ranges and ship empty. |
| PVF-Q10 | O&M per kWp ships empty. The long-term total stays hidden until it is set. |
| PVF-Q11 | Annual price change ships empty and is not treated as zero. No tariff is prefilled. |
| PVF-Q12 | No default operating profile. The visitor enters days and hours. The shape is flat across those hours and labelled as a Lynx method. |
| PVF-Q13 | Module watt-peak, size and degradation are empty. No panel count is invented. |
| PVF-Q14 | System losses start at 14, from the PVGIS example, status to be confirmed, and the visitor can edit them between 5 and 30. |
| PVF-Q15 | Setbacks, flat-roof tilts, row spacing, gaps and near-shading factors are empty. Only "Not assessed" (factor 1, labelled) produces a yield adjustment. |
| PVF-Q16 | No battery. |
| PVF-Q17 | No lifetime. |
| PVF-Q18 | James Cutter supplied the title-case lockup on 4 December 2026. This draft uses that transparent PNG on light backgrounds and the white lockup on dark backgrounds. The lowercase descriptor is not the default. Matt still signs the tool off before it goes live. |
| PVF-Q19 | Comfortaa only. No second typeface. |
| PVF-Q20 | No aerial imagery and no map snapshot in the PDF. A public style URL can be added later. |
| PVF-Q21 | No G98/G99 notice and no DC/AC ratio. The approved disclaimer still says those assessments are not included. |
| PVF-Q22 | PVGIS is credited as PVGIS © European Union plus the database name returned for that call. postcodes.io and imagery attributions say the exact wording is still to be confirmed. |
| PVF-Q23 | No anti-spam challenge. Honeypot and a three-second timing check only. |
| PVF-Q24 | Privacy wording is the draft in the brief. Retention is empty, so there is no automatic purge. The plugin does not edit the privacy page. The privacy notice version setting starts empty. |
| PVF-Q25 | No photos. |
| PVF-Q26 | The draft NZC Solar sentence is in the copy file. A ticked box is stored and nothing is sent to NZC Solar. No NZC Solar privacy URL is invented. |
| PVF-Q27 | No analytics and no cookie banner inside the plugin. The site tag `GT-5N26XK7` is untouched. |
| PVF-Q28 | Host PHP, SMTP and CSP are not confirmed here. The plugin targets PHP 8.1+ and records the local test version in the test plan. Suggested CSP is in `docs/security-headers.md` and is not sent. |
| PVF-Q29 | Out of scope. The live calculator page was not changed. |
| PVF-Q30 | JSON-LD is off. The word "free" is not used. |
| PVF-Q31 | Carbon is off. The sentence "Carbon impact: Lynx can provide this at consultation." is shown. |
| PVF-Q32 | No engineering accuracy review has been run. One part has been compared with an hour-by-hour match: the split of generation into used on site and exported (`docs/self-consumption-check.md`). That comparison led to the day-to-day spread of 0.6 in `assumptions.json`, which is still to be confirmed. |

The confidence labels use thresholds stored in `assumptions.json` with status "to be confirmed". Clearing those two values hides the rating.

## Confirmed by Matt Shaw, 9 December 2026

* **Carbon.** Show it. The shipped factor is DESNZ 2025, 0.177 kg CO2e per kWh, 2023 grid data, labelled and editable. Tonnes in year 1 and over the analysis period. No tree or car equivalent.
* **Report.** Available after the consultation form. The page and the PDF say "A member of our team will be in touch." No response time.
* **Wording.** "Choose a roof type" stays. Costs show when the settings are filled. The unset line is "Your indicative costs will be confirmed by a member of our team." The 25-year headline is the net saving after installation cost. The cost disclaimer is unchanged. Price bands and tariffs are still empty until Lynx confirms the figures.
* **Retention.** Keep indefinitely. No automatic deletion. Manual delete and export remain.
* **Spam check.** Cloudflare Turnstile, with the keys entered in the settings. Until the keys are saved, the honeypot and the timing check are used.

## Map, December 2026

These three are not decided.

* **Privacy wording.** The server sends the tile coordinates of the area being viewed to Ordnance Survey and, when aerial imagery is switched on, to Esri. The visitor's IP address is not sent to either of them. Owner: LSS Legal, then Matt.
* **Attribution wording.** The map shows "Contains OS data © Crown copyright and database right {year}" and, on aerial imagery, "Esri, Maxar, Earthstar Geographics, and the GIS User Community" plus a "Powered by Esri" link. Esri's current developer guidance also asks for that "Powered by Esri" text when the map is not drawn by an ArcGIS SDK. Their newer imagery credit list names more suppliers than the line above. Owner: Matt.
* **Esri on a public page.** Confirm that Esri's ArcGIS Location Platform terms, and the monthly allowance on the key, cover a public lead-generation page. A signed tile link can be reused by anyone for one hour. Owner: Matt.

Copy for the claims check, in `copy/en-GB.json` under `site`:

* "Aerial imagery is not available. Trace the roof on the street map."

Copy for the claims check, added with the results-first enquiry:

* "Get my free quote"
* "Figures sent with this enquiry"
* "These figures are sent with your enquiry. You can edit them before you submit."
* "No battery"
* "What happens next"
* "Site survey"
* "A visit to record the roof, access and the surroundings."
* "Structural assessment"
* "A check of whether the roof structure can carry the array."
* "Half-hourly data analysis"
* "A review of half-hourly electricity data for how the site uses power."
* "Proposal"
* "A written proposal for this site, covering the design and the price."
* "Grid (DNO) application"
* "An application to the distribution network operator for a grid connection."
* "Installation and commissioning"
* "The array is fitted and commissioned after the earlier steps."
* "Add your actual annual use for a more accurate result"
* "Kilowatt-hours a year. Leave this blank and the result assumes your annual use matches annual generation. You can change it on the results."
* "Sources"
* "Source"
* "Last checked {date}"
* "Indicative cost per kWp by roof type"
* "Lynx Sustainable Solutions indicative pricing"
* "Import and export rates"
* "Default rates"
* "Entered for this result"
* "Grid carbon factor"
* "PVGIS yield"
* "PVGIS © European Union, {database}"
* "Battery price"

The enquiry button is the visitor string that uses the word "free". PVF-Q30 recorded that the word was not used. The button is the exception, for this claims check.

## Still open, for Nick / engineering

Not answered. Left as they are.

* Working panel density `layout.workingKwpPerM2` 0.18 kWp per square metre.
* Module watt-peak, size and layout allowances.
* Operating profile, including `profile.dayToDaySpread` 0.6.
* Scope and grid connection.
