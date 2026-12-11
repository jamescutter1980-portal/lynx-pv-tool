# Technical choices

The build brief left these to the implementer. Business figures that were marked to be confirmed are still empty or labelled as unapproved. They are not filled with values from any other tool.

| Topic | Choice |
| --- | --- |
| Front end | Preact 10 and Vite. The shell stays smaller than React, and the map and PDF libraries load only when needed. |
| State | A small module in `app/src/state.ts`. No third-party store. |
| Charts | Inline SVG with a data table, not a chart library. |
| Map | MapLibre GL, loaded on the site step. With `LYNX_PV_TOOL_OS_KEY` the street map is Ordnance Survey Light_3857 (zooms 7 to 16) through this site's tile route. With `LYNX_PV_TOOL_ESRI_KEY` the visitor can switch to Esri World Imagery, also through this site. Neither key is sent to the browser. With no Ordnance Survey key the map stays an empty canvas, or the public style URL when `LYNX_PV_TOOL_MAP_STYLE` or the settings field is set. Drawing is click and keyboard, not Terra Draw. A click adds a point, a dashed line follows the points, and the outline closes on the first point or a double click. Escape cancels an outline that is not finished. No aerial image is stored on the server and none goes in the PDF. |
| Geometry | Geodesic area and a kink test live in `core/`, using the same spherical method as turf.js. A local metre grid is used for layout. Full EPSG:27700 is not used, because a datum grid was not shipped and a roof-sized outline does not need it. |
| Setbacks | While `layout.edgeSetbackM` is null, usable area is not given a number. The outline can still be measured. The label is "No design allowance applied yet." A positive setback does not invent an inset; usable area stays hidden until that inset is built against a confirmed allowance. |
| Module layout | Runs only when width, height and watt-peak are all set. Otherwise the tool says Lynx will confirm the module and the panel count. Gaps of null are treated as no gap and labelled. |
| Yield | One PVGIS 5.3 `PVcalc` call per plane through the REST proxy. The headline number is `E_y` after the near-shading rule. There is no hourly `seriescalc` call in this version. |
| Self-consumption | Typical days shaped from the PVGIS monthly totals, using a half-cosine from sunrise to sunset, scaled so the month still matches PVGIS. Each month is balanced as a bright day and a dull day in equal number (`profile.dayToDaySpread`, 0.6, to be confirmed), because one average day reads high against an hour-by-hour match. The value is fitted to that comparison, recorded in `docs/self-consumption-check.md`; it is not copied from another tool. Load is flat across the hours the visitor enters. No base load and no seasonal multipliers, because those assumptions are null. |
| Mounting | Pitched roofs send `building` and flat roofs send `free`, from assumptions, status still "to be confirmed". |
| Flat tilt | The visitor types the tilt. No racking angle is prefilled. East-west splitting is not done, because those tilts are null. |
| Match demand | The tool may send a second PVGIS call at a smaller kWp. The number on screen is that second response, not a scaled copy of the first. |
| Cache key | Includes peak power and the far-horizon switch as well as the brief's lat, lon, angle, aspect, loss, mounting and technology. Without peak power, a 1 kWp response would be reused for a different system size. |
| PVGIS limits | A plane that is not cached costs one call to PVGIS, and each call is counted against the visitor's address (40 a minute) on top of the limit on requests. One request stops asking PVGIS after 20 seconds. Stored answers are capped at 5,000; at the cap they are dropped and the cache starts again. |
| Settings tabs | Each tab is its own form. A setting the form did not post keeps its stored value, so saving one tab does not reset another. |
| Leads export | A cell that would start a formula in a spreadsheet (`=`, `+`, `-` or `@` first) is written with an apostrophe in front. |
| PDF | pdf-lib in the browser, with Comfortaa embedded and the white lockup on the dark header band. No map snapshot. |
| Fonts | Static Comfortaa instances generated from the SIL Open Font License source. WOFF2 for the page, TTF for the PDF. The family name inside the tool is `LynxComfortaa` so it does not rewrite the rest of the Divi page. Only the 600 weight is preloaded. Body size follows the live site: 15px, line-height 1.4, headings weight 600. |
| Logos | Title-case files James supplied. The 4 December 2026 JPG matches the existing transparent dark PNG (edge differences only), so that PNG is the light-background logo. The white transparent lockup is used on dark backgrounds. A settings field records the descriptor choice and defaults to title case. The lowercase files are not in this build. No accreditation marks and no project photos. |
| Button text on green | Dark text `#3C3C3B` on `#52D11E`. White on that green is about 2:1, so it is not used for tool text. |
| Analytics | None. No `gtag`, no `dataLayer`, no cookie. |
| CRM | Email via `wp_mail`, plus an optional HMAC-SHA256 webhook. HubSpot and solarVis classes exist and always return "not configured". An NZC Solar opt-in is stored and is never posted to NZC Solar. |
| Energy balance on failure | The previous yield is cleared. The screen shows the error and a retry. |
| Nonce | Logged-out visitors can call the public routes without a `wp_rest` nonce. Signed-in users must send a nonce for their own account. `GET /nonce` reads the logged-in cookie and issues that account's nonce, including after the page token has gone stale. |
| JSON-LD | Off unless the setting is on. No price and no "free". |
| Orange to-be-confirmed badge | Only when `WP_ENVIRONMENT_TYPE` is `local`, `development` or `staging`. |
