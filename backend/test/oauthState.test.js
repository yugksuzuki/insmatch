"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { newSession } = require("../src/session");
const { createState, consumeState, STATE_TTL_MS } = require("../src/oauthState");

test("state é aleatório a cada login", () => {
  const a = createState(newSession(), "pinterest");
  const b = createState(newSession(), "pinterest");
  assert.notEqual(a, b);
  assert.ok(a.length >= 43); // 32 bytes em base64url
});

test("state correto é aceito uma única vez", () => {
  const session = newSession();
  const state = createState(session, "pinterest");
  assert.equal(consumeState(session, "pinterest", state), true);
  assert.equal(consumeState(session, "pinterest", state), false);
});

test("state errado, ausente ou de outro provedor é recusado", () => {
  const session = newSession();
  const state = createState(session, "instagram");
  assert.equal(consumeState(session, "instagram", "randomString123"), false);
  assert.equal(consumeState(session, "instagram", undefined), false);
  const other = createState(session, "pinterest");
  assert.equal(consumeState(session, "instagram", other), false);
  assert.equal(consumeState(null, "instagram", state), false);
});

test("state expirado é recusado", () => {
  const session = newSession();
  const now = Date.now();
  const state = createState(session, "pinterest", now);
  assert.equal(consumeState(session, "pinterest", state, now + STATE_TTL_MS + 1), false);
});
