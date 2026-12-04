# Lynx PV Feasibility Tool

Draft WordPress plugin that puts a Lynx Sustainable Solutions solar PV feasibility and design tool for **commercial buildings** on a Divi page. Version 0.1.0. Nothing in this repository is approved for the live site at https://lynxsustainablesolutions.co.uk/. Do not install it there, and do not call that site from tests.

The working name is **Solar PV feasibility and design tool**. Matt Shaw decides the public name, the figures, the copy and the go-live.

## Install on staging

Full steps for the site manager are in [docs/install.md](docs/install.md). Short version:

1. Back up the staging site. Keep it closed and `noindex`.
2. Upload `dist/lynx-pv-tool-0.1.0.zip` (Plugins → Add New → Upload Plugin) and activate it. The zip unpacks to `wp-content/plugins/lynx-pv-tool/`.
3. In `wp-config.php`, define `LYNX_PV_TOOL_LEAD_KEY` as a new base64-encoded 32-byte key generated on the server:

   ```php
   define('LYNX_PV_TOOL_LEAD_KEY', 'paste-a-new-base64-key');
   ```

4. In **Lynx PV Tool**, leave the notification inbox pointed at a test mailbox, and leave the public email and phone empty unless Matt has confirmed them. Leave payback, carbon and retention unset. The warnings on that screen are expected.
5. Exclude `lynx-pv-tool`, `/wp-json/lynx-pv-tool/` and `wp-content/plugins/lynx-pv-tool/assets/dist/` from minify, combine and page cache. See [lynx-pv-tool/readme.txt](lynx-pv-tool/readme.txt).
6. Add `[lynx_pv_tool]` in a Divi Shortcode or Code module. Keep the site header and footer.
7. Do not redirect `/price-calculator/` and do not edit the live privacy page.

Rollback: deactivate the plugin, or replace the folder with the previous zip and activate it again. Leads stay unless **Delete all lead data on uninstall** was ticked before the plugin was deleted.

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

`npm test` runs the calculation tests, the shell render test, the numeric lint on `core/`, and the copy lint. `composer test` runs the plugin tests (encryption, PVGIS parsing, rate limiting, lead validation, public config). `npm run zip` writes `dist/lynx-pv-tool-0.1.0.zip` and fails if the plugin tree contains a private-key pattern.

## Layout

* `lynx-pv-tool/` is the plugin that WordPress loads.
* `core/` is the calculation package.
* `app/` is the Preact front end, built into `lynx-pv-tool/assets/dist/`.
* `docs/` records install steps, open decisions, and the checks that still need staging.

Open items for Matt Shaw are listed in [docs/open-for-matt.md](docs/open-for-matt.md).
