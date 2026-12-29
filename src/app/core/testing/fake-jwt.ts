// Helpers exclusivos de teste (FE-1): montam JWTs falsos (assinatura irrelevante,
// o front so le a claim `exp`) e gravam uma sessao no localStorage.

const TOKEN_STORAGE_KEY = 'auth_token';
const FIRST_NAME_STORAGE_KEY = 'auth_first_name';

export function base64UrlEncode(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function createFakeJwt(payload: unknown): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  return `${header}.${base64UrlEncode(JSON.stringify(payload))}.signature`;
}

/** JWT com `exp` deslocado `offsetSeconds` a partir de agora (negativo = expirado). */
export function createJwtExpiringIn(offsetSeconds: number): string {
  return createFakeJwt({ exp: Math.floor(Date.now() / 1000) + offsetSeconds });
}

export function storeValidSession(firstName = 'Ana'): string {
  const token = createJwtExpiringIn(3600);
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(FIRST_NAME_STORAGE_KEY, firstName);
  return token;
}

export function storeExpiredSession(firstName = 'Ana'): string {
  const token = createJwtExpiringIn(-60);
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(FIRST_NAME_STORAGE_KEY, firstName);
  return token;
}
