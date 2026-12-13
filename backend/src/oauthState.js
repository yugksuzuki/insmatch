"use strict";

/**
 * Parâmetro `state` do OAuth 2.0 (RFC 6749, seção 10.12).
 *
 * Cada início de login gera um valor aleatório e imprevisível, guardado na
 * sessão do servidor. No callback, o valor recebido precisa ser igual ao
 * guardado, ainda válido e é consumido (uso único). Isso impede que um site
 * terceiro force o navegador da vítima a concluir um login com o código de
 * autorização do atacante (CSRF no login).
 */

const crypto = require("node:crypto");

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutos

function createState(session, provider, now = Date.now()) {
  const value = crypto.randomBytes(32).toString("base64url");
  session.oauthStates[provider] = { value, expiresAt: now + STATE_TTL_MS };
  return value;
}

function consumeState(session, provider, received, now = Date.now()) {
  if (!session) return false;
  const stored = session.oauthStates[provider];
  delete session.oauthStates[provider]; // uso único, mesmo se falhar

  if (!stored || typeof received !== "string") return false;
  if (now > stored.expiresAt) return false;

  const a = Buffer.from(stored.value);
  const b = Buffer.from(received);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b); // comparação em tempo constante
}

module.exports = { STATE_TTL_MS, createState, consumeState };
