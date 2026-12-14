=== Lynx PV Feasibility Tool ===
Contributors: lynxsustainablesolutions
Stable tag: 0.8.2
Requires at least: 6.6
Tested up to: 7.1.5
Requires PHP: 8.1
License: Proprietary

Indicative solar PV feasibility and design tool for commercial buildings, for the Lynx Sustainable Solutions website.

== Description ==

Draft plugin, version 0.8.2. It is not approved for the live site. Matt Shaw is the only person who can approve the copy, the figures, the privacy wording and a go-live.

Place `[lynx_pv_tool]` in a Divi Shortcode or Code module. The optional block `lynx-pv-tool/tool` saves the same shortcode.

The plugin does not set cookies, does not call gtag, and does not load Google Fonts.

== Installation ==

See docs/install.md in the source repository. Install only on a closed staging copy until go-live is approved. Do not change the live site, `/price-calculator/`, or the live privacy page as part of installing this zip.

1. Back up the staging site.
2. Upload this zip from Plugins, Add New, Upload Plugin, then activate it.
3. Add `LYNX_PV_TOOL_LEAD_KEY` to wp-config.php. Generate the value on the server. Do not reuse an example from the repository.
4. Open Lynx PV Tool. Leave the public email and phone empty unless they have been confirmed. Leave payback, carbon and retention unset. The admin warnings are expected.
5. Exclude the handles and paths below from minify, combine and page cache.

== Cache and minify exclusions ==

Do not concatenate, defer in a way that breaks modules, or rewrite:

* script and style handle `lynx-pv-tool`
* files under `wp-content/plugins/lynx-pv-tool/assets/dist/` (the map and PDF chunks are loaded by dynamic import and are named `lynx-pv-tool-map` and `lynx-pv-tool-pdf`)
* `wp-content/plugins/lynx-pv-tool/assets/fonts/`

Do not page-cache REST routes under `/wp-json/lynx-pv-tool/`.

The tool page can be cached as HTML only if the nonce is not a stale copy shared between visitors. The app refreshes the nonce from `GET /wp-json/lynx-pv-tool/v1/nonce`, which sends `Cache-Control: no-store`. If a cache still serves a broken tool, exclude the tool page from full-page cache. Confirm with two logged-out browsers before UAT.

Turn off rocket-loader and "defer all JavaScript" on the tool page.

== Changelog ==

= 0.8.2 - 14 December 2026 =

* Expected system life is 20 to 25 years. A traced roof is inset by the edge setback. Shading on the roof is recorded and does not change the figures.
* The Playground install is `lynx-pv-tool-0.8.2.zip?v=0.8.2`.

= 0.8.1 - 14 December 2026 =

* The fourth operating profile is labelled "Evening-peak profile".
* The export sentence follows the export share saved in the settings.
* The Playground install is `lynx-pv-tool-0.8.1.zip?v=0.8.1`.

= 0.8.0 - 14 December 2026 =

* Panel density is 0.235 kWp per square metre. Ten percent of generation is exported. The module line is Longi LR7-60HVD 540M or similar.
* Flat roofs offer south-facing and east/west layouts at 10 degrees. The battery panel is off until an administrator turns it on.
* The Playground install is `lynx-pv-tool-0.8.0.zip?v=0.8.0`.

= 0.7.4 - 12 December 2026 =

* The enquiry button is "Request a design consultation". The figures note, the illustrative 28p and 9p rates, and the NZC Solar sentence are updated.
* The Playground install is `lynx-pv-tool-0.7.4.zip?v=0.7.4`.

= 0.7.3 - 12 December 2026 =

* Aerial imagery is credited as "Esri, Vantor, Earthstar Geographics, and the GIS User Community", with the Powered by Esri link.
* Solar data is credited as "Data and calculations based on PVGIS – © European Union, Joint Research Centre", with the database and years when they are known.
* The Playground install is `lynx-pv-tool-0.7.3.zip?v=0.7.3`.

= 0.7.2 - 12 December 2026 =

* A Terms of Use URL can be saved in the settings. The footer and the enquiry show the link only after a URL is saved.
* The Playground install is `lynx-pv-tool-0.7.2.zip?v=0.7.2`.

= 0.7.1 - 11 December 2026 =

* The source mark is a small superscript. The results step has one enquiry button. The cards and the dark panel share the quote figures, and the indicative cost line shows the range.

= 0.7.0 - 10 December 2026 =

* Indicative roof costs are the starting figures. A battery can be added as a separate option. The results and the PDF say the figures are indicative.

= 0.6.2 - 9 December 2026 =

* Charts animate as they come into view. A replay control sits on each chart.

= 0.6.1 - 9 December 2026 =

* The chart entrance plays when the results are already on screen. The Playground install is pinned to this version.

= 0.6.0 - 9 December 2026 =

* On-screen charts animate into view, and the bars and ring have a light sense of depth. The PDF stays flat. Motion is skipped when reduced motion is requested.

= 0.5.1 - 9 December 2026 =

* Charts use one colour for each series. Amber is electricity use. The payback line is dark and dashed. Starting values show their units.

= 0.5.0 - 9 December 2026 =

* Results charts use Lynx green, a deeper green, a light green and amber. Grey is only for labels and axes. Monthly bars, a June and December daily area, a used-on-site ring, and a cumulative saving line can be read as a table as well. The PDF uses the same colours.

= 0.4.0 - 9 December 2026 =

* Estimates appear once a site, a roof area and a roof type are known. Unknown near shading and a blank annual use no longer hide the figures.

= 0.3.3 - 9 December 2026 =

* Roof-type prices, a separate grid-connection line over 50 kWp, and default import and export rates of 28p and 9p.

= 0.3.2 - 9 December 2026 =

* Roof tilt and direction start at 35 degrees and south. A failed Next brings the first problem into view.

= 0.3.1 - 9 December 2026 =

* Demo mode, off by default, uses a bundled Warrington sample when a lookup does not answer. The Playground blueprint turns it on and loads the example costs.

= 0.3.0 - 9 December 2026 =

* Carbon uses the DESNZ 2025 factor. The report is available after the consultation form. Costs show when the settings are filled. Enquiries are kept indefinitely.

= 0.2.0 - 6 December 2026 =

* Generation and the used-on-site split show before cost settings are filled in. Money stays off until a cost result is available. The cost bands stay on the server.

= 0.1.0 - 4 December 2026 =

* First draft build for staging review. Commercial buildings only. No live install.
