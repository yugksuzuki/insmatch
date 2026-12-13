// Endereço da API. Em produção, trocar pelo domínio do backend.
const API_BASE = "http://localhost:3001";

// O login acontece por navegação de página inteira: o backend redireciona
// para o provedor e recebe o retorno. O navegador nunca recebe o token.
document.getElementById("login-instagram").addEventListener("click", () => {
  window.location.href = `${API_BASE}/auth/instagram`;
});

document.getElementById("login-pinterest").addEventListener("click", () => {
  window.location.href = `${API_BASE}/auth/pinterest`;
});
