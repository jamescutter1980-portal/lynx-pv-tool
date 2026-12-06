import { createHmac, timingSafeEqual } from 'node:crypto';

const PREFIX = 'lynx-pv-tool.form.v1.';

/** Signed Unix time issued when the form is shown. The visitor's clock is not used. */
export function signFormToken(issuedAt: number, secret: string): string {
  const issued = Math.floor(issuedAt);
  const mac = createHmac('sha256', secret).update(PREFIX + String(issued)).digest('hex');
  return String(issued) + '.' + mac;
}

export function checkFormToken(
  token: string,
  now: number,
  secret: string,
  minAgeSeconds: number,
  maxAgeSeconds: number,
): 'ok' | 'fast' | 'stale' | 'invalid' {
  const dot = token.indexOf('.');
  if (dot <= 0 || secret === '') {
    return 'invalid';
  }
  const issuedText = token.slice(0, dot);
  if (!/^\d+$/.test(issuedText)) {
    return 'invalid';
  }
  const issued = Number(issuedText);
  const expected = signFormToken(issued, secret);
  const left = Buffer.from(expected);
  const right = Buffer.from(token);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return 'invalid';
  }
  const age = Math.floor(now) - issued;
  if (age < minAgeSeconds) {
    return 'fast';
  }
  if (age > maxAgeSeconds) {
    return 'stale';
  }
  return 'ok';
}
