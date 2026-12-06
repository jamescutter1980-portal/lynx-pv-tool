# CRM mapping

No CRM has been chosen (PVF-Q4). The plugin stores the lead in WordPress and can email the notification inbox. An optional webhook sends the same JSON. The address must be `https` and must pass `wp_http_validate_url()`. Any other address is not saved and is not called.

## Webhook signature

The receiver should refuse the request unless all of the following hold.

1. The body is the JSON object for the lead, with one extra field, `timestamp`. That field is a Unix time in seconds, added by the plugin when it sends.
2. The header `X-Lynx-Pv-Tool-Timestamp` is the same Unix time as `timestamp` in the body.
3. The header `X-Lynx-Pv-Tool-Signature` is `sha256=` followed by the HMAC-SHA256 of the raw body bytes. The key is the webhook secret stored in WordPress. The secret is not in the repository.
4. The timestamp is recent. Five minutes is a reasonable window. An older body is a replay and should be refused, even when the signature matches.

Example shape, not a live request:

```
X-Lynx-Pv-Tool-Timestamp: 1700000000
X-Lynx-Pv-Tool-Signature: sha256=<hmac of the raw body>

{"ref":"LPV1","timestamp":1700000000}
```

The previous form, a signature of the body with no timestamp, is no longer sent.

HubSpot and solarVis adapters are present and return `not_configured`. They do not call those services.

The NZC Solar referral flag is included in the stored lead and in the internal email. The email says that nothing was sent to NZC Solar. There is no NZC Solar endpoint.

| Lead field | Email | Webhook body | NZC Solar |
| --- | --- | --- | --- |
| Reference | Subject and body | `ref` | Not sent |
| Organisation, site postcode, site type, kWp | Body | `contact`, `site`, `design` | Not sent |
| Name, email, phone | Admin screen only, not the subject | Inside the encrypted record's payload when the webhook is on | Not sent |
| Marketing opt-in and wording hashes | Body says yes or no | `consents` | Not sent |
| NZC Solar opt-in | Body says requested or not, and that nothing was sent | `nzcReferralOptIn` | Not sent |

Marketing email to the visitor is not sent. A visitor confirmation email is not sent.

Do not turn the webhook on until the URL, the secret and the data-sharing arrangement are agreed. The secret is write-only in the settings screen.
