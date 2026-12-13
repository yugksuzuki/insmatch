"use strict";

const express = require("express");
const axios = require("axios");
const {
  getOrCreateSession,
  getSession,
  destroySession,
} = require("./session");
const { createState, consumeState } = require("./oauthState");

const PROVIDERS = ["instagram", "pinterest"];

/** Página simples de retorno. Nunca inclui token nem dado do usuário. */
function resultPage(title, message) {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${title}</title></head>` +
    `<body style="font-family:sans-serif;text-align:center;padding:2rem"><h2>${title}</h2><p>${message}</p></body></html>`;
}

/** Log de erro sem corpo da resposta, para não gravar dados sensíveis. */
function logProviderError(provider, err) {
  const status = err.response ? err.response.status : "sem resposta";
  console.error(`[oauth:${provider}] falha na troca do código (status: ${status}): ${err.message}`);
}

/**
 * Valida o retorno do provedor antes de qualquer chamada externa.
 * Devolve a sessão quando está tudo certo, ou null depois de já ter respondido.
 */
function checkCallback(req, res, provider) {
  if (req.query.error) {
    res.status(400).send(resultPage("Login cancelado", "A autorização não foi concedida."));
    return null;
  }
  const session = getSession(req);
  if (!consumeState(session, provider, req.query.state)) {
    res.status(403).send(resultPage("Login recusado", "Pedido inválido ou expirado. Tente entrar de novo."));
    return null;
  }
  if (typeof req.query.code !== "string" || req.query.code.length === 0) {
    res.status(400).send(resultPage("Login recusado", "Código de autorização ausente."));
    return null;
  }
  return session;
}

function createApp(env = process.env, http = axios) {
  const app = express();
  app.disable("x-powered-by");

  // Sonda de saúde para orquestradores (Docker, Kubernetes).
  app.get("/health", (req, res) => res.json({ status: "ok" }));

  // ---------------------------------------------------------------- Instagram
  // Atenção: o endpoint abaixo é o da Instagram Basic Display API, que a Meta
  // desativou em 04/12/2024. O fluxo fica como registro do MVP; a migração
  // está descrita em docs/adr/0002-oauth2-instagram-pinterest.md.
  app.get("/auth/instagram", (req, res) => {
    const session = getOrCreateSession(req, res);
    const state = createState(session, "instagram");
    const url = new URL("https://api.instagram.com/oauth/authorize");
    url.searchParams.set("client_id", env.INSTAGRAM_CLIENT_ID || "");
    url.searchParams.set("redirect_uri", env.INSTAGRAM_REDIRECT_URI || "");
    url.searchParams.set("scope", "user_profile,user_media");
    url.searchParams.set("response_type", "code");
    url.searchParams.set("state", state);
    res.redirect(url.toString());
  });

  app.get("/auth/instagram/callback", async (req, res) => {
    const session = checkCallback(req, res, "instagram");
    if (!session) return;
    try {
      const body = new URLSearchParams({
        client_id: env.INSTAGRAM_CLIENT_ID || "",
        client_secret: env.INSTAGRAM_CLIENT_SECRET || "",
        grant_type: "authorization_code",
        redirect_uri: env.INSTAGRAM_REDIRECT_URI || "",
        code: req.query.code,
      });
      const tokenRes = await http.post("https://api.instagram.com/oauth/access_token", body.toString(), {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      });
      // O token fica só no servidor, ligado à sessão.
      session.tokens.instagram = {
        accessToken: tokenRes.data.access_token,
        userId: tokenRes.data.user_id,
        obtainedAt: Date.now(),
      };
      res.send(resultPage("Instagram conectado", "Você já pode fechar esta janela."));
    } catch (err) {
      logProviderError("instagram", err);
      res.status(502).send(resultPage("Erro", "Não foi possível autenticar com o Instagram."));
    }
  });

  // ---------------------------------------------------------------- Pinterest
  app.get("/auth/pinterest", (req, res) => {
    const session = getOrCreateSession(req, res);
    const state = createState(session, "pinterest");
    const url = new URL("https://www.pinterest.com/oauth/");
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", env.PINTEREST_CLIENT_ID || "");
    url.searchParams.set("redirect_uri", env.PINTEREST_REDIRECT_URI || "");
    url.searchParams.set("scope", "boards:read,pins:read,user_accounts:read");
    url.searchParams.set("state", state);
    res.redirect(url.toString());
  });

  app.get("/auth/pinterest/callback", async (req, res) => {
    const session = checkCallback(req, res, "pinterest");
    if (!session) return;
    try {
      // A API v5 do Pinterest autentica o app com HTTP Basic (client_id:client_secret)
      // e recebe o corpo como application/x-www-form-urlencoded.
      const credentials = Buffer.from(
        `${env.PINTEREST_CLIENT_ID || ""}:${env.PINTEREST_CLIENT_SECRET || ""}`
      ).toString("base64");
      const body = new URLSearchParams({
        grant_type: "authorization_code",
        code: req.query.code,
        redirect_uri: env.PINTEREST_REDIRECT_URI || "",
      });
      const tokenRes = await http.post("https://api.pinterest.com/v5/oauth/token", body.toString(), {
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });
      session.tokens.pinterest = {
        accessToken: tokenRes.data.access_token,
        refreshToken: tokenRes.data.refresh_token,
        expiresIn: tokenRes.data.expires_in,
        obtainedAt: Date.now(),
      };
      res.send(resultPage("Pinterest conectado", "Você já pode fechar esta janela."));
    } catch (err) {
      logProviderError("pinterest", err);
      res.status(502).send(resultPage("Erro", "Não foi possível autenticar com o Pinterest."));
    }
  });

  // ------------------------------------------------------------ Estado e saída
  // Informa só QUAIS contas estão conectadas, nunca os tokens.
  app.get("/api/conexoes", (req, res) => {
    const session = getSession(req);
    const conexoes = {};
    for (const provider of PROVIDERS) {
      conexoes[provider] = Boolean(session && session.tokens[provider]);
    }
    res.json(conexoes);
  });

  app.post("/auth/logout", (req, res) => {
    destroySession(req, res);
    res.status(204).end();
  });

  return app;
}

module.exports = { createApp };
