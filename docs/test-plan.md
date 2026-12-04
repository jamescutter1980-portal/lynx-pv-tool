# Test plan

Do not run these checks against https://lynxsustainablesolutions.co.uk/.

## Automated in this repository

```bash
npm test
composer test
npm run build
npm run zip
```

| Check | Where |
| --- | --- |
| Azimuth, area, self-intersection, slope, null setback | `core/test/core.test.ts` |
| Layout of a known rectangle, and no module count when the module is unset | same |
| Warrington PVGIS fixture: 937.49 kWh within 0.5%, database PVGIS-SARAH3, 2005–2023 | same, fixture recorded from PVGIS 5.3 on 4 December 2026 (the totals match the 2 December 2026 brief) |
| Near shading "little" with a null factor hides the yield | same |
| 24-hour self-consumption fixture, flat operating hours, PVGIS annual total preserved | same |
| Year-1 money from the visitor's rate, 0% escalation, payback hidden unless the visitor enters a cost | same |
| Shell render: commercial copy, no residential path, payback and carbon sentences, no mailto when contact is empty | `app/src/app.test.tsx` |
| No business literals in `core/src` outside `math.ts` and `patterns.ts` | `scripts/lint-core-numbers.mjs` |
| Copy lint: disclaimers, NZC Solar in full, banned claims | `scripts/lint-copy.mjs` |
| Encryption round trip, ciphertext is not plaintext, wrong key fails | `tests/php/PluginTest.php` |
| Rate-limit window | same |
| postcodes.io and PVGIS parsing, PVGIS host, cache key includes peak power | same |
| Lead honeypot, timing, NZC flag forced off without the question, subject has no name or email | same |
| Public config omits the notification inbox and webhook URL | same |
| Uninstall table list keeps leads unless the flag is on | same |
| Confirmed assumption without an approver is stored as to be confirmed | same |

PHPUnit does not boot WordPress. The classes under test do not need it. A local activation check is below.

## Local activation

Checked on a disposable local WordPress **7.1.5** (the live site's version) with PHP **8.3.6** and the SQLite database drop-in. Divi was not installed. The live site was not contacted.

Observed:

* The plugin activated. `wp_lynx_pv_tool_leads` and `wp_lynx_pv_tool_cache` were created. Deactivate and activate again kept an existing settings value.
* Administrators receive `lynx_pv_tool_manage`.
* `GET /geocode` without `X-WP-Nonce` returned 403. With a valid nonce, `WA1 1RW` returned England and latitude 53.379958.
* `POST /yield` for the Warrington reference (1 kWp, loss 14, tilt 35, aspect 0, free-standing) returned `E_y` 937.49.
* A lead with the NZC Solar box posted but the PPA question false was stored with the referral flag off. The ciphertext did not contain the email address. Decrypting it with the server key did. `nzcTransmitted` in the response was false. Marketing was stored as not opted in.
* A published page with `[lynx_pv_tool hero="true"]` included `#lss-pvf-root`, the module script, the stylesheet, the Comfortaa 600 preload, and a `/contact/` link. A page without the shortcode loaded none of those. The local environment sent `noindex` and `X-Frame-Options: SAMEORIGIN`. JSON-LD was absent.

Repeat the install from [docs/install.md](install.md) on the real staging copy before UAT.

## Still needs the staging site

* Divi two-column row, full-width section, Addons for Divi, WP Carousel, Site Kit, and real-time auto find and replace.
* Two logged-out browsers and the cache plugin that staging actually uses.
* axe-core on the real tool page, then NVDA and Firefox, keyboard only, and 400% zoom.
* Lighthouse mobile, after a baseline of the same page without the shortcode. Targets: accessibility 100, performance at least 85 or no worse than that baseline, CLS at most 0.1.
* PDF open time on a mid-range laptop.
* Map centre time once an imagery provider exists. With the empty canvas, geocoding still has to return country and coordinates.
* SMTP delivery to the test inbox.
* A security review. This build does not claim that one has been done.
