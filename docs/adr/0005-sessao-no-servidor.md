# ADR 0005: Sessão no servidor; token nunca vai ao navegador

- **Status:** Aceita
- **Data:** 2026-12

## Contexto

Na versão inicial, os callbacks do OAuth devolviam o *access token* no corpo da resposta HTTP (`Token: ...`), e o login do Pinterest usava um `state` fixo (`randomString123`). O token ficava visível na tela, no histórico e em extensões do navegador; o `state` fixo anulava a proteção contra CSRF.

## Decisão

- O navegador recebe apenas um **identificador de sessão aleatório** (32 bytes, `crypto.randomBytes`) num cookie `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
- O `state` do OAuth e os tokens ficam **na sessão do servidor**. O `state` vale 10 minutos, é de uso único e é comparado em tempo constante.
- A rota `/api/conexoes` informa apenas se cada conta está conectada (`true`/`false`).
- `SameSite=Lax` (e não `Strict`) é necessário porque o retorno do provedor é uma navegação vinda de outro site; com `Strict` o cookie não seria enviado no callback.

## Consequências

- Positivas: tokens fora do alcance do JavaScript da página e de XSS; CSRF no login bloqueado; comportamento coberto por testes (`backend/test/`).
- Negativas: o armazenamento atual é **em memória**. Reiniciar o processo encerra as sessões, e com mais de uma réplica cada pedido pode cair numa réplica que não conhece a sessão.
- Próximo passo: mover as sessões para **Redis** (com TTL nativo) antes de escalar horizontalmente, e persistir tokens de longa duração cifrados.

## Alternativas consideradas

- **JWT assinado no cookie:** evita armazenamento no servidor, mas colocaria o token do provedor (ou o `state`) do lado do cliente, e revogar um JWT antes de expirar exige uma lista de bloqueio no servidor de qualquer forma.
- **`express-session`:** solução pronta e válida; a implementação própria tem menos de 100 linhas, sem dependência extra, e é fácil de explicar e testar. Trocar por `express-session` + `connect-redis` é natural quando o Redis entrar.
