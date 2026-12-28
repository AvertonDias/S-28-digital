/**
 * Base pública de produção do S-28 Digital.
 *
 * Links compartilháveis nunca podem usar a origem local do aplicativo
 * (Capacitor serve o código embutido a partir de https://localhost),
 * pois o destinatário receberia um endereço não clicável/fora do ar.
 */
export const PUBLIC_APP_ORIGIN = 'https://s-28-digital.vercel.app';

/**
 * Origem para links públicos compartilháveis (ex.: cartazes): mantém a
 * origem atual no site/PWA e troca localhost/Capacitor pela produção.
 */
export function getPublicOrigin(): string {
  const rawOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  return rawOrigin.includes('localhost') || rawOrigin.startsWith('capacitor:')
    ? PUBLIC_APP_ORIGIN
    : rawOrigin;
}

/**
 * Link de convite de ajudante: sempre na base pública de produção, tanto
 * gerando pelo aplicativo quanto pelo site/PWA. O token, sua expiração,
 * uso único e revogação são tratados fora daqui e não mudam.
 */
export function buildHelperInviteUrl(tokenId: string): string {
  return `${PUBLIC_APP_ORIGIN}/register?token=${tokenId}`;
}
