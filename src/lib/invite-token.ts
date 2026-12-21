import { Timestamp } from 'firebase/firestore';

export const INVITE_TTL_DAYS = 7;
export const INVITE_TTL_MS = INVITE_TTL_DAYS * 24 * 60 * 60 * 1000;

/**
 * Gera token criptográfico URL-safe com 24 bytes aleatórios (32 caracteres base64url, 192 bits de entropia).
 */
export function generateSecureInviteToken(): string {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;

  if (cryptoApi?.getRandomValues) {
    const bytes = new Uint8Array(24);
    cryptoApi.getRandomValues(bytes);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  if (cryptoApi?.randomUUID) {
    return cryptoApi.randomUUID().replace(/-/g, '') + cryptoApi.randomUUID().replace(/-/g, '').slice(0, 16);
  }

  throw new Error('Web Crypto API indisponível para gerar token de convite seguro.');
}

export function isValidInviteIdFormat(token: unknown): token is string {
  return (
    typeof token === 'string' &&
    token.length > 0 &&
    token.length <= 128 &&
    token !== '.' &&
    token !== '..' &&
    /^[a-zA-Z0-9_.-]+$/.test(token)
  );
}

/**
 * Tokens fortes gerados após o endurecimento possuem >= 32 caracteres URL-safe.
 * Tokens antigos baseados em Math.random().toString(36) (~20-24 chars) são rejeitados para novos vínculos.
 */
export function isStrongInviteToken(token: unknown): token is string {
  return typeof token === 'string' && token.length >= 32 && token.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(token);
}

export function createInviteExpiryTimestamp(nowMs = Date.now()): Timestamp {
  return Timestamp.fromMillis(nowMs + INVITE_TTL_MS);
}

export function getInviteExpiryMs(inviteData: { expiresAt?: unknown } | null | undefined): number | null {
  if (!inviteData || inviteData.expiresAt == null) return null;
  const raw = inviteData.expiresAt as { toMillis?: () => number; seconds?: number };
  if (typeof raw === 'object' && typeof raw.toMillis === 'function') {
    const ms = raw.toMillis();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof raw === 'object' && typeof raw.seconds === 'number') {
    return raw.seconds * 1000;
  }
  if (typeof inviteData.expiresAt === 'number' && Number.isFinite(inviteData.expiresAt)) {
    return inviteData.expiresAt;
  }
  if (inviteData.expiresAt instanceof Date) {
    const ms = inviteData.expiresAt.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof inviteData.expiresAt === 'string') {
    const ms = Date.parse(inviteData.expiresAt);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

export function isInviteExpired(inviteData: { expiresAt?: unknown } | null | undefined, nowMs = Date.now()): boolean {
  const expiryMs = getInviteExpiryMs(inviteData);
  if (expiryMs === null) return true;
  return nowMs >= expiryMs;
}

export function isInviteClaimedByOther(
  inviteData: { helperId?: string | null; usedAt?: unknown } | null | undefined,
  currentUid: string
): boolean {
  if (!inviteData) return false;
  if (inviteData.helperId && inviteData.helperId !== currentUid) return true;
  if (inviteData.usedAt && inviteData.helperId !== currentUid) return true;
  return false;
}
