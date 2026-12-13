"use strict";

/**
 * Sessão mínima do lado do servidor.
 *
 * O navegador recebe apenas um identificador aleatório (256 bits) num cookie
 * HttpOnly. Tudo o que é sensível (state do OAuth, access tokens) fica guardado
 * aqui, no servidor, e nunca é devolvido ao navegador.
 *
 * Limitação conhecida: o armazenamento é em memória. Serve para o MVP e para
 * uma única réplica. Em produção com várias réplicas, trocar por Redis
 * (ver docs/DEVOPS.md e docs/adr/0005-sessao-no-servidor.md).
 */

const crypto = require("node:crypto");

const SESSION_COOKIE = "yf_sid";
const SESSION_TTL_MS = 60 * 60 * 1000; // 1 hora

const store = new Map();

function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name) cookies[name] = decodeURIComponent(value);
  }
  return cookies;
}

function newSession() {
  return { createdAt: Date.now(), oauthStates: {}, tokens: {} };
}

function isExpired(session, now = Date.now()) {
  return now - session.createdAt > SESSION_TTL_MS;
}

function cookieOptions() {
  return {
    httpOnly: true, // JavaScript da página não lê o cookie
    sameSite: "lax", // permite o retorno do OAuth (navegação GET de outro site)
    secure: process.env.NODE_ENV === "production", // só HTTPS em produção
    maxAge: SESSION_TTL_MS,
    path: "/",
  };
}

/** Devolve a sessão do pedido, criando uma nova se não houver ou se expirou. */
function getOrCreateSession(req, res) {
  const id = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  const existing = id && store.get(id);
  if (existing && !isExpired(existing)) return existing;
  if (id) store.delete(id);

  const newId = crypto.randomBytes(32).toString("base64url");
  const session = newSession();
  store.set(newId, session);
  res.cookie(SESSION_COOKIE, newId, cookieOptions());
  return session;
}

/** Devolve a sessão existente sem criar uma nova (ou null). */
function getSession(req) {
  const id = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  const session = id && store.get(id);
  if (!session || isExpired(session)) return null;
  return session;
}

function destroySession(req, res) {
  const id = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (id) store.delete(id);
  res.clearCookie(SESSION_COOKIE, { ...cookieOptions(), maxAge: undefined });
}

/** Remove sessões expiradas para a memória não crescer sem limite. */
function sweepExpired(now = Date.now()) {
  for (const [id, session] of store) {
    if (isExpired(session, now)) store.delete(id);
  }
}

module.exports = {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  parseCookies,
  newSession,
  getOrCreateSession,
  getSession,
  destroySession,
  sweepExpired,
};
