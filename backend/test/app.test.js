"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../src/app");

const env = {
  INSTAGRAM_CLIENT_ID: "ig-id",
  INSTAGRAM_CLIENT_SECRET: "ig-secret",
  INSTAGRAM_REDIRECT_URI: "http://localhost/auth/instagram/callback",
  PINTEREST_CLIENT_ID: "pin-id",
  PINTEREST_CLIENT_SECRET: "pin-secret",
  PINTEREST_REDIRECT_URI: "http://localhost/auth/pinterest/callback",
};

// Cliente HTTP falso: nenhum teste chama o Instagram ou o Pinterest de verdade.
function fakeHttp(calls) {
  return {
    async post(url, body, options) {
      calls.push({ url, body, options });
      return { data: { access_token: "TOKEN-SECRETO", user_id: "123", refresh_token: "R", expires_in: 3600 } };
    },
  };
}

async function withServer(http, fn) {
  const server = createApp(env, http).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

async function startLogin(base, provider) {
  const res = await fetch(`${base}/auth/${provider}`, { redirect: "manual" });
  assert.equal(res.status, 302);
  const location = new URL(res.headers.get("location"));
  const cookie = res.headers.get("set-cookie").split(";")[0];
  assert.match(res.headers.get("set-cookie"), /HttpOnly/i);
  return { state: location.searchParams.get("state"), cookie };
}

test("/health responde ok", async () => {
  await withServer(fakeHttp([]), async (base) => {
    const res = await fetch(`${base}/health`);
    assert.deepEqual(await res.json(), { status: "ok" });
  });
});

test("callback com state inválido é recusado sem chamar o provedor", async () => {
  const calls = [];
  await withServer(fakeHttp(calls), async (base) => {
    const { cookie } = await startLogin(base, "pinterest");
    const res = await fetch(`${base}/auth/pinterest/callback?code=abc&state=randomString123`, {
      headers: { cookie },
    });
    assert.equal(res.status, 403);
    assert.equal(calls.length, 0);
  });
});

test("callback sem cookie de sessão é recusado", async () => {
  const calls = [];
  await withServer(fakeHttp(calls), async (base) => {
    const { state } = await startLogin(base, "instagram");
    const res = await fetch(`${base}/auth/instagram/callback?code=abc&state=${state}`);
    assert.equal(res.status, 403);
    assert.equal(calls.length, 0);
  });
});

test("login válido guarda o token no servidor e não o devolve ao navegador", async () => {
  const calls = [];
  await withServer(fakeHttp(calls), async (base) => {
    const { state, cookie } = await startLogin(base, "pinterest");
    const res = await fetch(`${base}/auth/pinterest/callback?code=abc&state=${state}`, {
      headers: { cookie },
    });
    assert.equal(res.status, 200);
    assert.ok(!(await res.text()).includes("TOKEN-SECRETO"));

    // Pinterest v5: credenciais do app em HTTP Basic, corpo form-urlencoded.
    assert.equal(calls.length, 1);
    assert.match(calls[0].options.headers.Authorization, /^Basic /);
    assert.ok(!calls[0].body.includes("pin-secret"));

    const conexoes = await (await fetch(`${base}/api/conexoes`, { headers: { cookie } })).json();
    assert.deepEqual(conexoes, { instagram: false, pinterest: true });
  });
});
