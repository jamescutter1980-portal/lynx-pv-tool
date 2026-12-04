export interface PublicConfig {
  restUrl: string;
  nonce: string;
  nonceHeader: string;
  pluginVersion: string;
  assumptionsVersion: string;
  copyVersion: string;
  privacyNoticeUrl: string;
  privacyNoticeVersion: string;
  consultationUrl: string;
  contactPath: string;
  toolTitle: string;
  flags: {
    showPayback: boolean;
    showCarbon: boolean;
    pdfRequiresLead: boolean;
    includeAgricultural: boolean;
    markTbc: boolean;
  };
  contact: { email?: string; phone?: string };
  mapStyleUrl: string;
  wordingHashes: { privacy: string; marketing: string; nzc: string };
  fonts: { regular: string; semibold: string; bold: string };
  logos?: {
    style: 'title-case' | 'lowercase';
    onLight: string;
    onDark: string;
    mark?: string;
    alt: string;
  };
  assumptions: import('../../core/src/assumptions').AssumptionsFile;
  copy: import('./i18n').CopyTree;
  economics?: import('./money').Economics;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function apiFetch(config: PublicConfig, path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set(config.nonceHeader || 'X-WP-Nonce', config.nonce);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`${config.restUrl}${path}`, { ...init, headers, credentials: 'same-origin' });
  if (response.status === 403 && retry) {
    const nonceResponse = await fetch(`${config.restUrl}nonce`, { credentials: 'same-origin', cache: 'no-store' });
    if (nonceResponse.ok) {
      const body = (await nonceResponse.json()) as { nonce?: string };
      if (body.nonce) {
        config.nonce = body.nonce;
        return apiFetch(config, path, init, false);
      }
    }
  }
  return response;
}

export async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string };
    return body.message || fallback;
  } catch {
    return fallback;
  }
}
