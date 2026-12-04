# CRM mapping

No CRM has been chosen (PVF-Q4). The plugin stores the lead in WordPress and can email the notification inbox. An optional webhook sends the same JSON with `X-Lynx-Pv-Tool-Signature: sha256=<hmac of the raw body>`.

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
