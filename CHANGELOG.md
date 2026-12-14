# Changelog

Dates are UK time.

## 0.8.2 — 14 December 2026

* Expected system life is shown as 20 to 25 years. The analysis period stays at 25 years. Panel degradation stays at 0.5 percent a year, labelled as an industry assumption and not a Lynx warranty.
* A traced roof is inset by a 0.5 m edge setback before the area is sized. The distance can be edited. A typed area says the setback is applied at design stage.
* Shading on the roof is None, Partial or Full. It is stored with the lead and does not change the figures.
* The Playground blueprint installs `lynx-pv-tool-0.8.2.zip?v=0.8.2`.

## 0.8.1 — 14 December 2026

* The fourth operating profile is labelled "Evening-peak profile". The stored value stays `domestic`.
* The open-items line says module size, edge setbacks and near-shading allowances are to be confirmed, and that final pricing is confirmed in a formal Lynx proposal.
* The export sentence uses the admin export share.
* The Playground blueprint installs `lynx-pv-tool-0.8.1.zip?v=0.8.1`.

## 0.8.0 — 14 December 2026

* Panel density is 0.235 kWp per square metre. Export is 10 percent of generation and used on site is 90 percent. Both are editable.
* The module line is Longi LR7-60HVD 540M or similar, 540 Wp. The visitor chooses Weekday operations, 24/7 operations, 7-day operations or a Domestic-style profile.
* Flat roofs are 10°. South-facing and East/West are both offered. The battery panel is off until an administrator turns it on. Grid connection names G98, G99 and G100.
* The Playground blueprint installs `lynx-pv-tool-0.8.0.zip?v=0.8.0`.

## 0.7.4 — 12 December 2026

* The enquiry button is "Request a design consultation". NZC Solar is named as a separate company, the trading name of NZC Portal Ltd.
* The full figures note is "Final pricing and a site-specific savings estimate will be confirmed in a formal Lynx proposal." The 28p and 9p rates are labelled as illustrative rates the visitor can change.
* The Playground blueprint installs `lynx-pv-tool-0.7.4.zip?v=0.7.4`.

## 0.7.3 — 12 December 2026

* Aerial imagery is credited as "Esri, Vantor, Earthstar Geographics, and the GIS User Community". The Powered by Esri link stays. Tiles and that credit are served by this site.
* Solar data is credited as "Data and calculations based on PVGIS – © European Union, Joint Research Centre", on the page, in What these figures mean, and in the PDF, with the database and years when they are known.
* The Playground blueprint installs `lynx-pv-tool-0.7.3.zip?v=0.7.3`.

## 0.7.2 — 12 December 2026

* The settings have a Terms of Use URL. The footer and the enquiry show "Terms of use" beside the privacy notice only when that URL is saved.
* The Playground blueprint installs `lynx-pv-tool-0.7.2.zip?v=0.7.2`.

## 0.7.1 — 11 December 2026

* The source mark beside each result is a small superscript, and the results step has one enquiry button, in the row with Back.
* The used-on-site and export figures, and the year-1 saving, use the same quote figures in the cards, the summary row and the dark panel. The indicative cost line shows the cost range, and it is hidden when there is no cost.
* The Playground blueprint installs `lynx-pv-tool-0.7.1.zip?v=0.7.1`.

## 0.7.0 — 10 December 2026

* Indicative roof costs are the starting figures: tile or slate £800 per kWp, trapezoidal metal £650, standing seam £760, and flat £710. They stay editable, and an empty roof field still falls back to the size bands.
* Cost and payback figures carry a short indicative note. A fuller note sits with the assumptions, and the same note is on the PDF cost page and in the footer. The wording can be edited in the settings.
* When more than a quarter of generation is exported, the results can show a battery option beside the solar-only figures. The solar-only calculation is unchanged. The battery is off until the visitor turns it on.

## 0.6.2 — 9 December 2026

* Each chart waits until about half of its plot is on screen, so scrolling down the results plays them one by one. Opening the results starts at the results heading. Each chart has a replay control, which is hidden when reduced motion is on.

## 0.6.1 — 9 December 2026

* Chart entrance waits until the start state has been painted, then plays, including when the chart is already on screen. Only an explicit reduced-motion setting skips it.
* The Playground blueprint loads `lynx-pv-tool-0.6.1.zip?v=0.6.1`. The page marks the plugin version in the HTML, and the settings screen shows it.

## 0.6.0 — 9 December 2026

* On-screen charts grow into view once: monthly bars rise in turn, a typical day draws across, the ring sweeps to its split, and the saving line draws with the payback marker last. The summary numbers count up. Motion is skipped when the visitor asks for reduced motion, and the figures stay in the table.
* Monthly bars have a light top and a darker side, the ring has a soft bevel, and the chart cards lift slightly on hover. The PDF charts stay flat.

## 0.5.1 — 9 December 2026

* Amber is used only for electricity use. The payback marker is a dark dashed line. The saving chart is green above zero and grey below zero, on screen and in the PDF.
* Chart axes use rounded steps and units. A typical day shows the hour and the kilowatt value. The used-on-site ring uses the same green as its key, and its pounds are the year-1 saving split into used-on-site and export.
* Starting values are written with their units, including import and export price, facing and roof pitch, in a two-column list on screen and in the PDF.

## 0.5.0 — 9 December 2026

* The results charts use the Lynx green for generation, a deeper green for energy used on site, a light green for export, and amber for electricity use. Grey is used only for labels, axes and gridlines.
* Monthly generation is a gradient bar chart with an electricity-use line and a switch between kWh and pounds when a rate is entered. A typical day is an area chart with a June and December switch. Used-on-site and exported energy is a ring with the share in the centre and the kWh and pound value of each.
* Cumulative saving is a line over the analysis period, starting from the installed cost and marking the year it crosses zero. It is shown only when a cost is configured or example values are loaded.
* Each chart has a hover and tap value, a legend that hides a series, keyboard focus on the points, and a table of the same numbers. Motion is skipped when the visitor asks for reduced motion. The PDF draws the monthly bars and the cumulative chart in the same colours.

## 0.4.0 — 9 December 2026

* Headline figures are calculated as soon as a site, a roof area and a roof type exist. Unknown near shading applies no adjustment instead of hiding generation. A blank annual electricity use is treated as equal to annual generation, using the same used-on-site method, and the visitor can change it on the results. Tilt, direction, rates and operating hours keep their starting values.
* The results and the PDF list those starting values, each with a way back to its field on screen. The firmness rating stays, and starting values keep it indicative instead of removing the figures.
* The line about a member of the team confirming a figure stays for installation cost only when no price is configured.

## 0.3.3 — 9 December 2026

* A system over the grid-connection threshold, 50 kWp unless that setting is changed, shows its own grid-connection line. When an amount is saved it is added to the cost used for payback and the net saving. When the amount is empty, the page says the cost will be confirmed. The amount is not a plugin default.
* Installation cost can be a price per kWp for tile or slate, trapezoidal metal, standing seam, and flat roofs. Size-band prices are used when that roof group has no price. A spread percent, if set, shows a low and a high. The installation line says it excludes VAT, scaffolding and grid connection costs.
* The import rate starts at 28 pence per kWh and the export rate at 9 pence per kWh. Both are filled in on the energy step, can be changed there, and can be changed in the settings. The results and the PDF state the rates used. Exported electricity uses the export rate.

## 0.3.2 — 9 December 2026

* Each roof starts at 35 degrees of tilt and 180 degrees (south). Both can be changed. Flat-roof racking tilt is still unset, so 35 is used until the visitor changes it. The page says these are starting values.
* When Next cannot continue, the first incomplete field is scrolled into view and focused. A prominent summary lists every problem as a link to its field.

## 0.3.1 — 9 December 2026

* Playground networking is switched on in the blueprint. Demo mode is off on a real install and on in that blueprint. When a postcode or solar lookup does not answer, demo mode uses a bundled Warrington (WA1) point and a bundled PVGIS 5.3 month for that point, scaled in the usual way. The page and the PDF say "Demo mode: sample location and solar data". A sample roof outline is shown so the roof step can be completed by typing the area.
* Outside demo mode, a failed postcode lookup or a map that does not load shows the error, a retry, and a way to continue by typing the roof area. A failed solar request can be tried again, and the visitor can go on without a generation figure.
* The Playground blueprint loads the example cost file, still labelled "Example values, not Lynx prices".

## 0.3.0 — 9 December 2026

* Carbon is shown. The shipped factor is the DESNZ 2025 value, 0.177 kg CO2e per kWh for UK electricity generated (2023 grid data), with the source named in the assumptions and the report. It can be edited in the settings. Year 1 and the analysis period are shown in tonnes. No tree or car equivalent is shown.
* The report downloads after the consultation form is submitted. The page and the PDF say "A member of our team will be in touch." No response time is promised.
* When cost settings are filled, the indicative costs are shown. When they are not, the page says "Your indicative costs will be confirmed by a member of our team." The admin screen keeps a notice until the cost settings are filled. The 25-year headline is the net saving after installation cost. A gross figure, when there is no installation cost, is secondary. The cost disclaimer is unchanged. No Lynx price is shipped.
* Enquiries are kept indefinitely unless a number of days is saved later. The retention notice is removed. Manual delete and the CSV export remain.
* Cloudflare Turnstile can be turned on with a site key and secret in the settings. The secret is not in the repository or the page. The form is still accepted on the honeypot and the timing check when the keys are empty, and the admin screen says so.
* The primary green is #52D11E. Secondary text and borders use #3C3C3B, #575756 and #8D8D8E. Small text on the green is #3C3C3B.
* The PDF cover uses one value size on every summary tile. The import-price row names the rate that was entered. Each assumption row has a label and a value. The report date is in UK form, for example 9 December 2026.

Not approved for https://lynxsustainablesolutions.co.uk/.

## 0.2.0 — 6 December 2026

* Where an installed cost is known, the 25-year figure takes that cost off and is labelled a net saving. Where no installed cost is known, the same total is labelled "25-year gross saving (before installation cost)".
* The roof-type box says "Choose a roof type".
* Money uses the modelled share of generation used on site, so the page does not show a second, fixed percentage.
* Generation and the used-on-site split are shown before cost settings are filled in. Money figures stay off, with one line: "Costs are not yet available." A working panel density of 0.18 kWp per square metre is in `config/assumptions.json` so a roof area can produce a system size. Matt Shaw has not confirmed that density.
* The pounds-per-kWp bands stay on the server. The browser receives the cost result only.
* The per-visitor limit increments in one database step. A forwarding header is trusted only when a setting names Cloudflare or a reverse proxy. That setting is off.
* Logged-out visitors can use the public routes without a nonce. A signed-in user receives a nonce for their own account when the page token is refreshed.
* The consultation form carries a server-signed time. A form that is sent too quickly, or after the time limit, is refused.
* REST addresses are built with `rest_url()`, so postcode lookup works when permalinks are plain.
* A webhook address must be https and must pass WordPress's URL check. The signed body includes a timestamp, and the same time is sent in `X-Lynx-Pv-Tool-Timestamp`.
* The admin screen keeps a warning until a retention period is saved. No period is set.
* The enquiry list has previous and next page links. The CSV export is unchanged.
* PVGIS is asked for 1 kWp and the answer is scaled to the system size. A check against a direct 10 kWp call at the same place, tilt and direction differed by a few hundredths of a kilowatt-hour.
* `npm test` and `npm run zip` no longer need Unix-only shell commands. The zip is built with `adm-zip`.

Not approved for https://lynxsustainablesolutions.co.uk/.

## 0.1.0, fixes of 5 December 2026

Faults found while checking the first draft. The version number has not been changed, and the zip in `dist/` has been rebuilt.

* Saving one settings tab no longer resets the others. Each tab's form posts only its own fields, and the fields it did not post were being written back empty or at their defaults.
* A lead no longer fails with a server error when the CRM mode is webhook. The lead route called the webhook sender in a way PHP 8 refuses.
* A day's generation now runs from sunrise to sunset. It was squeezed into the middle half of daylight, which put the share used on site about 7 percentage points low on average.
* Bright and dull days are balanced separately, using the new assumption `profile.dayToDaySpread` (0.6, to be confirmed). Without it the corrected curve reads about 5 points high. With it the split is within about 2 points, on average, of an hour-by-hour match across 118 UK cases. See [docs/self-consumption-check.md](docs/self-consumption-check.md).
* The leads export writes an apostrophe in front of any cell that would start a formula in a spreadsheet.
* One visitor can no longer use up the site's PVGIS allowance or hold a PHP worker. Calls that reach PVGIS have their own limit for each address, a request stops asking PVGIS after 20 seconds, and stored answers are capped at 5,000.
* The settings screen shows "Settings saved." after a save.
* The privacy notice version is cut to the 64 characters the lead table holds. A longer value would have failed every lead.
* The yield cache key includes the far-horizon switch.

Not approved for https://lynxsustainablesolutions.co.uk/.

## 0.1.0 — 4 December 2026

First draft of the Lynx PV Feasibility Tool for staging review.

Commercial buildings only. PVGIS 5.3 is called through the WordPress REST proxy, with a 30-day cache and rate limits. Leads are encrypted when `LYNX_PV_TOOL_LEAD_KEY` is set. Payback, carbon, module layout and aerial imagery stay hidden or labelled until Matt Shaw supplies the missing values.

Title-case Lynx lockups supplied by James Cutter are in the tool, the PDF header and the WordPress settings header. The transparent dark logo is used on light backgrounds. The white logo is used on dark backgrounds. The lowercase descriptor is not the default.

Not approved for https://lynxsustainablesolutions.co.uk/.
