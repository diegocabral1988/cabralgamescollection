/** Sessão do site: um cookie com validade, assinado com a senha de acesso. */

export const AUTH_COOKIE = "cgc_auth";
export const SESSION_SECONDS = 60 * 60 * 24 * 180;

const enc = new TextEncoder();

async function hmac(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compara sem revelar, pelo tempo de resposta, onde está a diferença. */
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSession(password: string, now = Date.now()) {
  const expires = Math.floor(now / 1000) + SESSION_SECONDS;
  return `${expires}.${await hmac(password, `sessao:${expires}`)}`;
}

export async function validSession(token: string | undefined, password: string, now = Date.now()) {
  const [expires, sig] = (token ?? "").split(".");
  if (!sig || !/^\d+$/.test(expires) || Number(expires) * 1000 <= now) return false;
  return sameText(sig, await hmac(password, `sessao:${expires}`));
}

export async function samePassword(given: string, expected: string) {
  return sameText(await hmac(expected, `senha:${given}`), await hmac(expected, `senha:${expected}`));
}

/** Identifica quem tenta entrar sem guardar o endereço IP. */
export const clientKey = (ip: string, password: string) => hmac(password, `ip:${ip}`);
