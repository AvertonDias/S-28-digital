const ALLOWED_EXACT_INTERNAL_PATHS = new Set<string>([
  '/',
  '/helpers',
  '/history',
  '/inventory-report',
  '/magazine-display',
  '/order-form',
  '/order-schedule',
  '/posters',
  '/cartazes',
  '/profile',
  '/s60',
  '/special-orders',
  '/stats',
]);

const ALLOWED_PREFIX_PATTERNS: RegExp[] = [
  /^\/guest\/[a-zA-Z0-9_.-]{1,128}$/,
  /^\/posters\/public\/[a-zA-Z0-9_.-]{1,128}$/,
  /^\/cartazes\/public\/[a-zA-Z0-9_.-]{1,128}$/,
  /^\/public-posters\/[a-zA-Z0-9_.-]{1,128}$/,
];

const DANGEROUS_SCHEME_REGEX = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

function isAllowedInternalPathname(pathname: string): boolean {
  if (ALLOWED_EXACT_INTERNAL_PATHS.has(pathname)) {
    return true;
  }
  return ALLOWED_PREFIX_PATTERNS.some((pattern) => pattern.test(pathname));
}

/**
 * Valida e normaliza um parâmetro `redirect` interno para evitar open redirect
 * (bloqueia URLs externas, protocol-relative //, barras invertidas \, javascript:, data: e rotas fora da allowlist).
 */
export function sanitizeInternalRedirect(rawRedirect: string | null | undefined): string | null {
  if (!rawRedirect || typeof rawRedirect !== 'string') return null;

  const trimmed = rawRedirect.trim();
  if (!trimmed || trimmed.length > 512) return null;
  if (CONTROL_CHARS_REGEX.test(trimmed)) return null;
  if (trimmed.includes('\\')) return null;

  let decodedOnce = trimmed;
  try {
    decodedOnce = decodeURIComponent(trimmed);
  } catch {
    return null;
  }

  if (
    CONTROL_CHARS_REGEX.test(decodedOnce) ||
    decodedOnce.includes('\\') ||
    DANGEROUS_SCHEME_REGEX.test(trimmed) ||
    DANGEROUS_SCHEME_REGEX.test(decodedOnce) ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    decodedOnce.startsWith('//')
  ) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, 'https://app.local');
  } catch {
    return null;
  }

  if (parsed.origin !== 'https://app.local') return null;
  if (parsed.username || parsed.password) return null;

  const normalizedPathname =
    parsed.pathname.length > 1 && parsed.pathname.endsWith('/')
      ? parsed.pathname.slice(0, -1)
      : parsed.pathname;

  if (!isAllowedInternalPathname(normalizedPathname)) {
    return null;
  }

  return `${normalizedPathname}${parsed.search}`;
}

export function extractGuestTokenFromRedirect(safeRedirect: string | null): string | null {
  if (!safeRedirect) return null;
  const pathname = safeRedirect.split('?')[0];
  const match = pathname.match(/^\/guest\/([a-zA-Z0-9_.-]{1,128})$/);
  return match ? match[1] : null;
}
