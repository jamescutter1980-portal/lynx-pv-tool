# Install on staging

These steps are for a **staging copy** or a local site. They are not permission to change the live site.

To click through the tool with no install of your own, open the WordPress Playground link in the repository README. It loads this branch's zip into a temporary site. Cost fields start empty. Who performs them is still open (likely the site maintainer named in the footer, PVF-Q28).

The plugin is version 0.7.0. Demo mode is off. Turn it on only for a Playground or other offline demo. Acceptance testing is aimed at WordPress 7.1.5 and Divi 5.18.1. The header says `Requires at least: 6.6` so a local or staging stack on 6.6 or newer can still install it.

1. Take a full backup of the staging site (files and database).
2. Confirm staging is password-protected or otherwise closed, and that it sends `noindex`. Point the plugin's notification email at a test inbox, not a customer-facing inbox.
3. In WordPress admin: Plugins → Add New → Upload Plugin → choose `lynx-pv-tool-0.7.0.zip` → Install Now → Activate.
4. If the host or a security plugin blocks plugin uploads, install via SFTP into `wp-content/plugins/lynx-pv-tool/` and then activate.
5. Add the encryption key to `wp-config.php`:

   ```php
   define('LYNX_PV_TOOL_LEAD_KEY', 'base64-of-32-random-bytes');
   ```

   Generate that value on staging. Do not copy a placeholder from this repository. Do not put a secret map key in the database or the browser.

   The map, when you want street and aerial tiles, also needs two constants in `wp-config.php`. Leave them out and the map stays the plain canvas.

   ```php
   define('LYNX_PV_TOOL_OS_KEY', 'key-from-os-data-hub');
   define('LYNX_PV_TOOL_ESRI_KEY', 'key-from-arcgis-location-platform');
   ```

   The Ordnance Survey key is an OS Maps API key from an OS Data Hub project on the free OS OpenData plan: [osdatahub.os.uk](https://osdatahub.os.uk/). The aerial key is an ArcGIS Location Platform access token from [location.arcgis.com](https://location.arcgis.com/). The browser never sees either key. Tiles are fetched by PHP, so the map only works on a staging site that can reach the internet. WordPress Playground cannot fetch tiles, and with these constants absent it keeps the plain canvas.
6. Open **Lynx PV Tool**. Leave public contact fields empty unless Matt Shaw has confirmed them. Set the test notification inbox. Leave the price bands empty until they are confirmed. Carbon shows the DESNZ 2025 factor. Retention is keep indefinitely. The cost-settings notice and the Turnstile notice are expected until those are filled. Confirm the privacy notice URL.
7. Exclude `lynx-pv-tool`, the files under `wp-content/plugins/lynx-pv-tool/assets/dist/`, and `/wp-json/lynx-pv-tool/` from minify, combine and object or page cache. The nonce route `GET /wp-json/lynx-pv-tool/v1/nonce` sends `Cache-Control: no-store`. Confirm with two logged-out browsers that each request still works. If it does not, exclude the tool page from full-page cache. Turn off rocket-loader and "defer all JavaScript" on that page.
8. Create or edit a staging page in Divi. Keep the site header and footer. Add a Shortcode or Code module with `[lynx_pv_tool]`. Optional intro copy can sit in a Divi text module above it. It is not final until Matt approves it. The page should not add a second H1 if the shortcode is showing the tool title. `hero="true"` draws the dark band inside the tool: `[lynx_pv_tool hero="true"]`.
9. Work through [docs/test-plan.md](test-plan.md) on desktop and mobile before anyone is invited to UAT.
10. Do not repeat this on the live site, do not redirect `/price-calculator/`, and do not edit the live privacy page, until Matt has approved the go-live, the privacy update, the copy, the figures and the URL (PVF-Q3, PVF-Q24).

Set `WP_ENVIRONMENT_TYPE` to `local`, `development` or `staging` on non-production sites. The plugin then adds `noindex` on the tool page and an orange "To be confirmed" outline. On production it does not add that outline.

The tool refuses to run, and refuses leads, on a non-HTTPS production request. Local and development environments may use HTTP.

Rollback on staging: deactivate and delete the plugin (leads remain unless the delete-on-uninstall box was ticked), or replace the folder with the previous zip and activate it again. Deactivation stops the daily purge cron and front-end assets. It keeps settings and leads.

There is no automatic update server. Upload a newer zip when one is issued. Database overrides and leads are not replaced by the files in the zip.
