# Suggested security headers

This plugin does not send a Content-Security-Policy. A policy that is too tight would break Divi and Site Kit (PVF-Q28). The tool page does send `X-Frame-Options: SAMEORIGIN` so the tool is not framed by another site.

A host-level policy, only after it has been tried on staging with Divi and Site Kit still working, could start from:

```
Content-Security-Policy: frame-ancestors 'self'
```

A fuller policy, still to be tested, would allow the site's own scripts and styles, the map style host once one is chosen, and tile hosts once one is chosen. Until then the tool does not contact a tile host.

`connect-src` for the tool itself only needs `'self'` (the WordPress REST routes). PVGIS and postcodes.io are called by PHP on the server, not by the browser.

Do not put API keys, the lead encryption key, or the webhook secret in the policy, the page, or the zip.

REST responses under `/wp-json/lynx-pv-tool/` send `Cache-Control: no-store`.

Leads are encrypted with libsodium `secretbox`. If `LYNX_PV_TOOL_LEAD_KEY` is missing or not 32 bytes, the form is refused and nothing is written in plaintext.

No security review has been done. This note is not that review.
