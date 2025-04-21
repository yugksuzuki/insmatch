require("dotenv").config();
const express = require("express");
const axios = require("axios");
const app = express();
const port = process.env.PORT || 3001;

app.get("/auth/instagram", (req, res) => {
  const redirectUri = encodeURIComponent(process.env.INSTAGRAM_REDIRECT_URI);
  const instagramUrl = `https://api.instagram.com/oauth/authorize` +
    `?client_id=${process.env.INSTAGRAM_CLIENT_ID}` +
    `&redirect_uri=${redirectUri}` +
    `&scope=user_profile,user_media` +
    `&response_type=code`;
  res.redirect(instagramUrl);
});

app.get("/auth/instagram/callback", async (req, res) => {
  const code = req.query.code;
  try {
    const tokenRes = await axios.post("https://api.instagram.com/oauth/access_token", null, {
      params: {
        client_id: process.env.INSTAGRAM_CLIENT_ID,
        client_secret: process.env.INSTAGRAM_CLIENT_SECRET,
        grant_type: "authorization_code",
        redirect_uri: process.env.INSTAGRAM_REDIRECT_URI,
        code
      }
    });
    const accessToken = tokenRes.data.access_token;
    const userId = tokenRes.data.user_id;
    res.send(`✅ Instagram login OK. Token: ${accessToken}, UserID: ${userId}`);
  } catch (err) {
    console.error("Erro ao obter token do Instagram:", err.response?.data || err.message);
    res.status(500).send("Erro ao autenticar com Instagram");
  }
});

app.get("/auth/pinterest", (req, res) => {
  const redirectUri = encodeURIComponent(process.env.PINTEREST_REDIRECT_URI);
  const pinterestUrl = `https://www.pinterest.com/oauth/` +
    `?response_type=code` +
    `&client_id=${process.env.PINTEREST_CLIENT_ID}` +
    `&redirect_uri=${redirectUri}` +
    `&scope=boards:read,pins:read,user_accounts:read` +
    `&state=randomString123`;
  res.redirect(pinterestUrl);
});

app.get("/auth/pinterest/callback", async (req, res) => {
  const code = req.query.code;
  try {
    const tokenRes = await axios.post("https://api.pinterest.com/v5/oauth/token", {
      grant_type: "authorization_code",
      code,
      client_id: process.env.PINTEREST_CLIENT_ID,
      client_secret: process.env.PINTEREST_CLIENT_SECRET,
      redirect_uri: process.env.PINTEREST_REDIRECT_URI,
    });
    const accessToken = tokenRes.data.access_token;
    res.send(`✅ Pinterest login OK. Token: ${accessToken}`);
  } catch (err) {
    console.error("Erro ao obter token do Pinterest:", err.response?.data || err.message);
    res.status(500).send("Erro ao autenticar com Pinterest");
  }
});

app.listen(port, () => {
  console.log(`🚀 YourFace backend rodando em http://localhost:${port}`);
});
