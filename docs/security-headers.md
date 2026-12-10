# Suggested security headers

This plugin does not send a Content-Security-Policy. A policy that is too tight would break Divi and Site Kit (PVF-Q28). The tool page does send `X-Frame-Options: SAMEORIGIN` so the tool is not framed by another site.

A host-level policy, only after it has been tried on staging with Divi and Site Kit still working, could start from:

```
Content-Security-Policy: frame-ancestors 'self'
```

`connect-src` for the tool itself only needs `'self'` (the WordPress REST routes). No extra host is required for the map. Ordnance Survey and Esri tiles are fetched by PHP and served from `/wp-json/lynx-pv-tool/v1/tiles/`. The visitor's browser does not contact those providers. PVGIS and postcodes.io are also called by PHP, not by the browser.

Successful tile responses may be cached by the browser. Other REST responses under `/wp-json/lynx-pv-tool/` stay `Cache-Control: no-store`.

Do not put API keys, the lead encryption key, or the webhook secret in the policy, the page, or the zip.

Leads are encrypted with libsodium `secretbox`. If `LYNX_PV_TOOL_LEAD_KEY` is missing or not 32 bytes, the form is refused and nothing is written in plaintext.

No security review has been done. This note is not that review.
