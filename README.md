# Lynx PV Feasibility Tool

Draft WordPress plugin that puts a Lynx Sustainable Solutions solar PV feasibility and design tool for **commercial buildings** on a Divi page. Version 0.7.1. Nothing in this repository is approved for the live site at https://lynxsustainablesolutions.co.uk/. Do not install it there, and do not call that site from tests.

The working name is **Solar PV feasibility and design tool**. Matt Shaw decides the public name, the figures, the copy and the go-live.

## Roof-type prices

The installation price can be set per roof group, in pounds per kWp. When that group has no price, the size-band prices are used instead.

| Roof type in the tool | Price group |
| --- | --- |
| Pitched roof, tile | Pitched roof tile/slate |
| Pitched roof, slate | Pitched roof tile/slate |
| Pitched roof, metal | Pitched roof metal trapezoidal |
| Pitched roof, standing seam | Pitched roof standing seam |
| Flat roof, membrane | Flat roof |
| Flat roof, concrete | Flat roof |
| Flat roof, other | Flat roof |

A spread percent, if set, draws a low and a high around that price. The import rate starts at 28 pence per kWh and the export rate at 9 pence per kWh. Both can be changed in the settings and by the visitor.

## Install on staging

Full steps for the site manager are in [docs/install.md](docs/install.md). Short version:

1. Back up the staging site. Keep it closed and `noindex`.
2. Upload `dist/lynx-pv-tool-0.7.1.zip` (Plugins → Add New → Upload Plugin) and activate it. The zip unpacks to `wp-content/plugins/lynx-pv-tool/`.
3. In `wp-config.php`, define `LYNX_PV_TOOL_LEAD_KEY` as a new base64-encoded 32-byte key generated on the server:

   ```php
   define('LYNX_PV_TOOL_LEAD_KEY', 'paste-a-new-base64-key');
   ```

4. In **Lynx PV Tool**, leave the notification inbox pointed at a test mailbox, and leave the public email and phone empty unless Matt has confirmed them. Leave payback unset until the prices are confirmed. Carbon uses the DESNZ 2025 factor. Retention is keep indefinitely. A notice stays up while the cost settings are empty, and while Turnstile keys are not saved.
5. Exclude `lynx-pv-tool`, `/wp-json/lynx-pv-tool/` and `wp-content/plugins/lynx-pv-tool/assets/dist/` from minify, combine and page cache. See [lynx-pv-tool/readme.txt](lynx-pv-tool/readme.txt).
6. Add `[lynx_pv_tool]` in a Divi Shortcode or Code module. Keep the site header and footer.
7. Do not redirect `/price-calculator/` and do not edit the live privacy page.

Rollback: deactivate the plugin, or replace the folder with the previous zip and activate it again. Leads stay unless **Delete all lead data on uninstall** was ticked before the plugin was deleted.

## Try it without the live site

Do not install this on https://lynxsustainablesolutions.co.uk/.

WordPress Playground opens a temporary site in the browser. Cost fields start empty. The download does not ask for the consultation form. Leads on that site use a public demo key that must not be copied to a real server. The site disappears when the tab is closed.

https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/jamescutter1980-portal/lynx-pv-tool/cursor/lynx-pv-tool-mvp-b664/docs/playground-blueprint.json

Local WP, Local, or any other local WordPress 6.6 or newer: upload `dist/lynx-pv-tool-0.7.1.zip`, activate it, add a page with `[lynx_pv_tool hero="true"]`, and open **Lynx PV Tool → Costs and payback**. The roof rates start as indicative costs and can be edited. **Load demonstration settings** fills the size bands, maintenance and the grid connection amount for a local demo. Details are in [docs/install.md](docs/install.md).

## Tests

Local only. PHP 8.1 or newer and Node 22 are enough for the automated suite. A full WordPress activation check is in [docs/test-plan.md](docs/test-plan.md).

```bash
npm install
composer install
npm test
composer test
npm run build
npm run zip
```

`npm test` runs the calculation tests, the shell render test, the numeric lint on `core/`, and the copy lint. `composer test` runs the plugin tests (encryption, PVGIS parsing, rate limiting, lead validation, public config). `npm run zip` writes `dist/lynx-pv-tool-0.7.1.zip` and fails if the plugin tree contains a private-key pattern. The zip script uses the `adm-zip` package so it does not need a `zip` command.

## Layout

* `lynx-pv-tool/` is the plugin that WordPress loads.
* `core/` is the calculation package.
* `app/` is the Preact front end, built into `lynx-pv-tool/assets/dist/`.
* `docs/` records install steps, open decisions, and the checks that still need staging.

Open items for Matt Shaw are listed in [docs/open-for-matt.md](docs/open-for-matt.md).
