import { createHmac } from 'node:crypto';

/** JSON body with the Unix timestamp inside the signed message. */
export function webhookBody(lead: Record<string, unknown>, timestamp: number): string {
  return JSON.stringify({ ...lead, timestamp: Math.floor(timestamp) });
}

/** `sha256=` plus HMAC-SHA256 of the raw body, using the webhook secret as the key. */
export function webhookSignature(body: string, secret: string): string {
  return 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');
}

/** https only, with a host and no username or password. WordPress applies a further check. */
export function httpsWebhookUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') {
      return false;
    }
    if (parsed.username !== '' || parsed.password !== '') {
      return false;
    }
    return parsed.hostname !== '';
  } catch {
    return false;
  }
}
