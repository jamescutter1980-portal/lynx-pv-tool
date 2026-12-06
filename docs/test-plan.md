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
| A day of generation runs from sunrise to sunset; bright and dull days keep the PVGIS total | same |
| Share used on site against an hour-by-hour match, 118 UK cases | same, fixture `core/test/fixtures/hourly-match-reference.json`, see [self-consumption-check.md](self-consumption-check.md) |
| Year-1 money from the visitor's rate, 0% escalation, payback hidden unless the visitor enters a cost | same |
| Shell render: commercial copy, no residential path, payback and carbon sentences, no mailto when contact is empty | `app/src/app.test.tsx` |
| No business literals in `core/src` outside `math.ts` and `patterns.ts` | `scripts/lint-core-numbers.mjs` |
| Copy lint: disclaimers, NZC Solar in full, banned claims | `scripts/lint-copy.mjs` |
| Encryption round trip, ciphertext is not plaintext, wrong key fails | `tests/php/PluginTest.php` |
| Rate-limit window | same |
| postcodes.io and PVGIS parsing, PVGIS host, 1 kWp answer scaled to the system size, horizon still changes the cache key | same |
| Net saving takes off a known installed cost; without one the total is labelled gross | `core/test/round2.test.ts` |
| Money uses the modelled used-on-site share when both a profile and a fixed percentage are supplied | same |
| Working panel density shows generation; empty cost result leaves money out | same |
| A browser payload does not contain the pounds-per-kWp table | same |
| Form token: too fast, too old, and a bad signature are refused | same |
| Webhook body includes the timestamp and the signature is HMAC-SHA256 of that body; http addresses are refused | same |
| Visitor address ignores forwarding headers unless the setting names the proxy; the counter is add-then-check | `tests/php/PluginTest.php` |
| Signed-out requests are allowed without a nonce; signed-in requests need a valid one; the nonce route is recognised | same |
| Plain permalinks build `?rest_route=` addresses, and a postcode query is appended with `&` | same |
| Enquiry list pager: 45 rows at 20 per page has a next page, the last page does not | same |
| Quote result has capex and no rate table | same |
| Leads export: a cell cannot start a formula | same |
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

## Fixes of 5 December 2026

Checked in WordPress Playground (WordPress **7.1.5**, PHP **8.3.37**, SQLite), with the rebuilt zip uploaded over the first draft. The live site was not contacted. Playground cannot reach PVGIS, so a stand-in answered in its place for the yield checks.

Observed:

* Before the fix, saving only the title emptied the notification inbox and put the CRM mode back to email. After it, saving Contact handling and then Integrations kept both, and "Settings saved." was shown each time. Loading the example cost values kept them too.
* Before the fix, the webhook sender stopped with "Non-static method Lynx_Pv_Tool_Webhook::send() cannot be called statically". After it, a lead posted with the CRM mode at webhook and no secret set returned 201 with `webhook` false.
* A lead whose organisation began `=1+1` came out of the export as `'=1+1`, with the apostrophe first.
* Five requests of eight new planes each were answered. A sixth was refused with 429 and `Retry-After`. Planes already cached were still served.
* With the stand-in answering 429, a request for one plane returned 502 after three tries and about 3 seconds. With the stand-in taking 6 seconds a call, a request for eight planes stopped after four calls and about 24 seconds, where it would have run for 48. The last call was given a 2-second timeout. The four answers it had were cached.
* With 5,000 stored answers, the next one emptied the yield cache and was stored. A cached postcode lookup was untouched.
* The public page ran from postcode to report. For 270 kWp and 420,000 kWh on 5 days, 08:00 to 18:00, it showed 156,933 kWh self-consumed and 95,247 kWh exported, which is what `core/` gives for those inputs.

Not checked: real PVGIS, MySQL, Divi, email delivery, the PDF. `composer test` was not run, because the machine had no PHP. The new PHP assertions (the export cells and the horizon in the cache key) were run as plain PHP in Playground and passed.

## Still needs the staging site

* Divi two-column row, full-width section, Addons for Divi, WP Carousel, Site Kit, and real-time auto find and replace.
* Two logged-out browsers and the cache plugin that staging actually uses.
* axe-core on the real tool page, then NVDA and Firefox, keyboard only, and 400% zoom.
* Lighthouse mobile, after a baseline of the same page without the shortcode. Targets: accessibility 100, performance at least 85 or no worse than that baseline, CLS at most 0.1.
* PDF open time on a mid-range laptop.
* Map centre time once an imagery provider exists. With the empty canvas, geocoding still has to return country and coordinates.
* SMTP delivery to the test inbox.
* A security review. This build does not claim that one has been done.
