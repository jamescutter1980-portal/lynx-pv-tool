export interface RestRoutes {
  config: string;
  geocode: string;
  yield: string;
  lead: string;
  nonce: string;
  quote: string;
  formToken: string;
}

export interface PublicConfig {
  restUrl: string;
  routes?: Partial<RestRoutes>;
  nonce: string;
  nonceHeader: string;
  pluginVersion: string;
  assumptionsVersion: string;
  copyVersion: string;
  privacyNoticeUrl: string;
  privacyNoticeVersion: string;
  termsOfUseUrl?: string;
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
  tiles?: import('./map/tiles').TileConfig;
  turnstileSiteKey?: string;
  demoMode?: boolean;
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

const ROUTE_PATHS: Record<keyof RestRoutes, string> = {
  config: 'config',
  geocode: 'geocode',
  yield: 'yield',
  lead: 'lead',
  nonce: 'nonce',
  quote: 'quote',
  formToken: 'form-token',
};

/** Join a query onto an address that may already use ?rest_route=. */
export function appendQuery(url: string, query: Record<string, string>): string {
  const hashAt = url.indexOf('#');
  const hash = hashAt >= 0 ? url.slice(hashAt) : '';
  const without = hashAt >= 0 ? url.slice(0, hashAt) : url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    params.set(key, value);
  }
  const extra = params.toString();
  if (extra === '') {
    return url;
  }
  const joiner = without.includes('?') ? '&' : '?';
  return without + joiner + extra + hash;
}

export function restAddress(config: PublicConfig, name: keyof RestRoutes, query?: Record<string, string>): string {
  const given = config.routes?.[name];
  const base = given && given !== '' ? given : joinRest(config.restUrl, ROUTE_PATHS[name]);
  if (!query) {
    return base;
  }
  return appendQuery(base, query);
}

function joinRest(restUrl: string, path: string): string {
  if (restUrl.includes('rest_route=')) {
    const trimmed = restUrl.endsWith('/') ? restUrl.slice(0, -1) : restUrl;
    return trimmed.endsWith(path) ? trimmed : `${trimmed}/${path}`;
  }
  const base = restUrl.endsWith('/') ? restUrl : `${restUrl}/`;
  return `${base}${path}`;
}

export async function apiFetch(
  config: PublicConfig,
  name: keyof RestRoutes,
  init: RequestInit = {},
  retry = true,
  query?: Record<string, string>,
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (config.nonce) {
    headers.set(config.nonceHeader || 'X-WP-Nonce', config.nonce);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(restAddress(config, name, query), { ...init, headers, credentials: 'same-origin' });
  if (response.status === 403 && retry && name !== 'nonce') {
    const nonceResponse = await fetch(restAddress(config, 'nonce'), { credentials: 'same-origin', cache: 'no-store' });
    if (nonceResponse.ok) {
      const body = (await nonceResponse.json()) as { nonce?: string };
      if (body.nonce) {
        config.nonce = body.nonce;
        return apiFetch(config, name, init, false, query);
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
