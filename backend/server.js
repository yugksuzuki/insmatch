"use strict";

require("dotenv").config({ quiet: true });
const { createApp } = require("./src/app");
const { sweepExpired } = require("./src/session");

const REQUIRED_ENV = [
  "INSTAGRAM_CLIENT_ID",
  "INSTAGRAM_CLIENT_SECRET",
  "INSTAGRAM_REDIRECT_URI",
  "PINTEREST_CLIENT_ID",
  "PINTEREST_CLIENT_SECRET",
  "PINTEREST_REDIRECT_URI",
];

const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.warn(`Aviso: variáveis de ambiente ausentes: ${missing.join(", ")}`);
}

const port = process.env.PORT || 3001;
const app = createApp();

// Limpeza periódica das sessões expiradas (não segura o processo aberto).
setInterval(sweepExpired, 10 * 60 * 1000).unref();

app.listen(port, () => {
  console.log(`YourFace backend rodando em http://localhost:${port}`);
});
