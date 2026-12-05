# Changelog

Dates are UK time.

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
