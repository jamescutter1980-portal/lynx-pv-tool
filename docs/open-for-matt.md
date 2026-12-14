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
| PVF-Q8 | Indicative roof rates ship as tile or slate £800, trapezoidal £650, standing seam £760, and flat £710 per kWp. Nick confirmed these. They stay editable. |
| PVF-Q9 | Size-band prices still ship empty. They are only the fallback when a roof rate is empty. |
| PVF-Q10 | O&M per kWp ships empty. The long-term total stays hidden until it is set. |
| PVF-Q11 | Annual price change ships empty and is not treated as zero. No tariff is prefilled. |
| PVF-Q12 | Four operating profiles: Weekday operations, 24/7 operations, 7-day operations, Evening-peak profile. The stored key stays `domestic`. The profile is stored, shown and sent with the enquiry. The used-on-site split is a fixed 10 percent export. |
| PVF-Q13 | Module is Longi LR7-60HVD 540M or similar, 540 Wp. Width, height, degradation and lifetime were not given. Degradation stays 0.5 percent a year and the analysis period stays 25 years, both editable. |
| PVF-Q14 | System losses start at 14, from the PVGIS example, status to be confirmed, and the visitor can edit them between 5 and 30. |
| PVF-Q15 | Flat roofs are 10°. South-facing uses 500 mm between rows on the long edge. East/West stores 200 mm and 100 mm as editable values. Edge setbacks and near-shading factors stay empty. |
| PVF-Q16 | The battery calculation stays in the plugin. The public panel is off until an administrator turns Show the optional battery on. |
| PVF-Q17 | No lifetime. |
| PVF-Q18 | James Cutter supplied the title-case lockup on 4 December 2026. This draft uses that transparent PNG on light backgrounds and the white lockup on dark backgrounds. The lowercase descriptor is not the default. Matt still signs the tool off before it goes live. |
| PVF-Q19 | Comfortaa only. No second typeface. |
| PVF-Q20 | Street map is Ordnance Survey OpenData (Light). Aerial imagery is Esri World Imagery. Both are fetched by the plugin. The PDF still has no map snapshot. |
| PVF-Q21 | Grid connection is described as subject to DNO approval under G98, G99 or G100. No DC/AC ratio. |
| PVF-Q22 | PVGIS is credited as "Data and calculations based on PVGIS – © European Union, Joint Research Centre", with the database name and year span when that call returns them. postcodes.io attribution says the exact wording is still to be confirmed. |
| PVF-Q23 | No anti-spam challenge. Honeypot and a three-second timing check only. |
| PVF-Q24 | Privacy wording is the draft in the brief. Retention is empty, so there is no automatic purge. The plugin does not edit the privacy page. The privacy notice version setting starts empty. |
| PVF-Q25 | No photos. |
| PVF-Q26 | The draft NZC Solar sentence is in the copy file. A ticked box is stored and nothing is sent to NZC Solar. No NZC Solar privacy URL is invented. |
| PVF-Q27 | No analytics and no cookie banner inside the plugin. The site tag `GT-5N26XK7` is untouched. |
| PVF-Q28 | Host PHP, SMTP and CSP are not confirmed here. The plugin targets PHP 8.1+ and records the local test version in the test plan. Suggested CSP is in `docs/security-headers.md` and is not sent. |
| PVF-Q29 | Out of scope. The live calculator page was not changed. |
| PVF-Q30 | JSON-LD is off. The word "free" is not used. |
| PVF-Q31 | Carbon is off. The sentence "Carbon impact: Lynx can provide this at consultation." is shown. |
| PVF-Q32 | Nick Kennedy has answered the engineering questions recorded below. He will run the tool against a real Lynx design before launch. That check is a go-live gate. |

The confidence labels use thresholds stored in `assumptions.json` with status "to be confirmed". Clearing those two values hides the rating.

## Confirmed by Matt Shaw, 9 December 2026

* **Carbon.** Show it. The shipped factor is DESNZ 2025, 0.177 kg CO2e per kWh, 2023 grid data, labelled and editable. Tonnes in year 1 and over the analysis period. No tree or car equivalent.
* **Report.** Available after the consultation form. The page and the PDF say "A member of our team will be in touch." No response time.
* **Wording.** "Choose a roof type" stays. Costs show when the settings are filled. The unset line is "Your indicative costs will be confirmed by a member of our team." The 25-year headline is the net saving after installation cost. The cost disclaimer is unchanged. Price bands and tariffs are still empty until Lynx confirms the figures.
* **Retention.** Keep indefinitely. No automatic deletion. Manual delete and export remain.
* **Spam check.** Cloudflare Turnstile, with the keys entered in the settings. Until the keys are saved, the honeypot and the timing check are used.

## Confirmed costs and map

Nick has confirmed the indicative costs: roof rates of £800, £650, £760 and £710 per kWp, and the battery price of £100 per kWh of usable capacity. They stay editable in the settings.

Matt has chosen the map: Ordnance Survey OpenData (Light) for the street map and Esri World Imagery for aerial photos. The plugin fetches both, and the keys stay in `wp-config.php`.

## Map wording still open

The map product is chosen. These three are not.

* **Privacy wording.** The server sends the tile coordinates of the area being viewed to Ordnance Survey and, when aerial imagery is switched on, to Esri. The visitor's IP address is not sent to either of them. Owner: LSS Legal, then Matt.
* **Attribution wording.** The map shows "Contains OS data © Crown copyright and database right {year}" and, on aerial imagery, "Esri, Vantor, Earthstar Geographics, and the GIS User Community" plus a "Powered by Esri" link. The imagery credit is a fixed string sent with the proxied tiles. The visitor's browser does not call Esri for tiles or for attribution. Esri also documents a dynamic attribution service that can change the credit as the map moves. This build does not call that service. If Esri requires it, the call would still have to be made by this site, not by the visitor's browser. Owner: Matt, as part of the Esri confirmation below.
* **Esri on a public page.** Confirm that Esri's ArcGIS Location Platform terms, and the monthly allowance on the key, cover a public lead-generation page. A signed tile link can be reused by anyone for one hour. Owner: Matt.

Copy for the claims check, in `copy/en-GB.json` under `site`:

* "Aerial imagery is not available. Trace the roof on the street map."

Copy for the claims check, added with the results-first enquiry:

* "Request a design consultation"
* "We've started with illustrative UK commercial rates ({import}p import, {export}p export) that you can change to match your bills."
* "Enter your import electricity rate in pence per kWh."
* "Exported energy is 25% or less. You can still add a battery as an option."
* "Final pricing and a site-specific savings estimate will be confirmed in a formal Lynx proposal."
* "PPAs and tenant billing are handled by NZC Solar (a separate company, trading name of NZC Portal Ltd). Lynx Sustainable Solutions covers design, installation and O&M."
* "A formal engineering design and performance estimate."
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
* "Illustrative UK commercial rates (editable; replace with your actual tariff)"
* "Entered for this result"
* "Grid carbon factor"
* "PVGIS yield"
* "Data and calculations based on PVGIS – © European Union, Joint Research Centre"
* "Esri, Vantor, Earthstar Geographics, and the GIS User Community"
* "Powered by Esri"
* "Battery price"
* "Terms of use"

Copy for the claims check, added with the 14 December 2026 engineering answers:

* "Weekday operations"
* "24/7 operations"
* "7-day operations"
* "Evening-peak profile"
* "Operating profile"
* "Have half-hourly data? Share it at consultation for a more accurate result."
* "We assume {percent}% of generation is exported. Your actual split depends on your half-hourly demand and will be confirmed at consultation."
* "Operating profile: {name}. The used-on-site split uses the export assumption above. The profile is recorded for the consultation."
* "The operating profile is recorded with this result and sent with the enquiry."
* "System size uses a panel density of {density} kilowatt-peak per square metre. Lynx design figure, N. Kennedy, Dec 2026."
* "Panel density: {value} kilowatt-peak per square metre. Lynx design figure, N. Kennedy, Dec 2026."
* "Module: {text} ({value} Wp)."
* "South-facing"
* "East/West"
* "South-facing: {tilt}° pitch, {gap} mm between rows on the long edge of the modules."
* "East/West: {tilt}° pitch, {spacing} mm spacing, {longEdge} mm on the long edge."
* "South-facing flat roof: {value}° pitch, {extra} mm between rows on the long edge of the modules."
* "East/West flat roof: {text}° pitch, {value} mm spacing, {extra} mm on the long edge."
* "Grid connection is subject to DNO approval under G98, G99 or G100 as applicable."
* "An application to the distribution network operator for a grid connection. Grid connection is subject to DNO approval under G98, G99 or G100 as applicable."
* "Distribution network operator application outcome under G98, G99 or G100."
* "Each month shows generation from PVGIS. The year-1 pounds use the same export share as the rest of the result."
* "The used-on-site and exported areas use the same export share as the rest of the result. The shape follows the PVGIS monthly total. This is not an hourly PVGIS series."
* "Degrees from horizontal. A pitched roof starts at 35. A flat roof starts at 10."
* "Kilowatt-peak. Type it if you know it. If you leave it blank, the panel density set for this tool turns the roof area into a system size."
* "Expected system life: 20 to 25 years."
* "Module size and near-shading allowances: to be confirmed by Lynx. An edge setback of {value} m is applied. Final pricing is confirmed in a formal Lynx proposal."
* "Shading on the roof"
* "None"
* "Partial"
* "Full"
* "Shading will be assessed by Lynx at survey and may reduce generation."
* "This roof is too small after a {setback} m edge setback."
* "A {setback} m edge setback is applied at design stage."
* "System size uses the outline after a {setback} m edge setback."
* "Panel degradation: {value} percent a year. This is an industry assumption for crystalline silicon, not a Lynx warranty. Year 1 is not degraded."
* "Operating profile: {name}."
* "Flat-roof layout: {name}."
* "Flat-roof layout"

The enquiry button is "Request a design consultation". The word "free" is not used on a visitor-facing control.

## Go-live checklist

* **Terms of Use.** LSS Legal is drafting the public-page wording. Matt approves it. Paste the published URL into Terms of Use URL. Until that field has a URL, the link is hidden.
* **Privacy notice.** Confirm the published privacy page is the URL in the settings.
* **Map keys.** `LYNX_PV_TOOL_OS_KEY` and `LYNX_PV_TOOL_ESRI_KEY` in `wp-config.php` on staging, then on the live site only after go-live. The attribution lines above are still for Matt.
* **Engineering check.** Nick Kennedy runs this tool against a real Lynx design and accepts the result before the public page goes live. Owner: Nick Kennedy.

## LSS Legal, December 2026

Notes from LSS Legal's draft at `/workspace/lss/legal/solar-pv-feasibility-tool-terms-and-privacy-draft.md`.

* **Esri production.** Before the public page, Esri's production checklist needs pay-as-you-go billing with a card on file, and written confirmation from Esri that a server-side pass-through proxy is allowed. Aerial imagery is not cached on this server. Owner: Matt.
* **Northern Ireland.** Commercial use of `BT` postcodes needs a Land and Property Services licence. Matt to confirm whether the tool is Great Britain only or UK-wide.
* **Live site housekeeping.** LSS Legal noted the live site still needs the company name and number, and the privacy notice needs its address and retention brought up to date. Owner: LSS Legal, then Matt.

## Nick Kennedy, 14 December 2026

Answers applied in 0.8.0.

* Panel density is 0.235 kWp per square metre, editable, sourced as Lynx design figure, N. Kennedy, Dec 2026.
* Export is 10 percent of generation. Used on site is 90 percent. The share is editable.
* Module is Longi LR7-60HVD 540M or similar, 540 Wp.
* Operating profiles are Weekday operations, 24/7 operations, 7-day operations and Evening-peak profile. The stored value stays `domestic`. Matt has the final say on the label "Evening-peak profile". The shape is Nick's load shape. The tool stays commercial only.
* Flat roofs are 10°. South-facing rows are 500 mm apart on the long edge. East/West uses two PVGIS halves, azimuth -90 and +90.
* The battery panel is off on the public tool until an administrator turns it on.
* Grid connection names G98, G99 and G100. No DC/AC ratio.

## Still open, for Nick

* **Module degradation per year.** Not given as a Lynx warranty. The editable field stays at 0.5 percent a year, labelled as an industry assumption and not a Lynx warranty.
* **System lifetime.** Expected system life is shown as 20 to 25 years. The analysis period stays at 25 years and is editable. A single warranty life was not given.
* **East/West spacing.** Nick's words were "200mm spacing, 100mm spacing on the long edge". Those stay as `layout.flatEastWestSpacingMm` 200 and `layout.flatEastWestLongEdgeMm` 100, both editable, until he confirms which measurement is which.
* **Near-shading allowances.** Not given, so the None / Partial / Full choice is recorded with the lead and does not change the figures. Partial or Full shows that Lynx will assess shading at survey.
* **Half-hourly data upload.** Not built. The page says "Have half-hourly data? Share it at consultation for a more accurate result."
* **Batteries, carports and ground-mount.** Future. Battery code remains, and the public panel is off. There is no carport or ground-mount option. With a fixed 10 percent export, the battery offer that waits for export over 25 percent does not appear on its own.
