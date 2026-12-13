# ADR 0002: OAuth 2.0 Authorization Code com Pinterest e Instagram

- **Status:** Aceita, com revisão pendente para o Instagram
- **Data:** 2025-04 (revisada em 2026-12)

## Contexto

O produto precisa ler imagens de contas de terceiros. Pedir a senha do usuário é inaceitável; o padrão do setor é o OAuth 2.0 (RFC 6749), em que o usuário autoriza escopos específicos e o aplicativo recebe um token de acesso limitado a esses escopos.

## Decisão

- Usar o fluxo **Authorization Code** no servidor, com `client_secret` guardado só no backend.
- Pedir o **mínimo de escopos**: no Pinterest, `boards:read`, `pins:read` e `user_accounts:read`.
- Proteger o fluxo com `state` aleatório de uso único e manter os tokens só no servidor (detalhes em [ADR 0005](0005-sessao-no-servidor.md) e em [SEGURANCA.md](../SEGURANCA.md)).
- No Pinterest (API v5), autenticar o aplicativo na troca do código com **HTTP Basic** (`client_id:client_secret`) e corpo `application/x-www-form-urlencoded`, como a API exige. A versão original enviava as credenciais num corpo JSON; isso foi corrigido em dezembro de 2026.

## Revisão pendente: Instagram

O código usa a **Instagram Basic Display API** (`api.instagram.com/oauth/authorize`, escopos `user_profile,user_media`). A Meta desativou essa API em **4 de dezembro de 2024**; hoje o fluxo não funciona. Além disso, nenhuma API da Meta expõe as publicações **salvas** ou **curtidas** de um usuário para aplicativos de terceiros. As opções são:

1. Migrar para a *Instagram API with Instagram Login*, que só atende contas profissionais (comerciais ou de criador) e só lê a mídia publicada pela própria conta.
2. Remover o Instagram do MVP e concentrar a coleta no Pinterest, onde os pins salvos são justamente o sinal de gosto que o produto procura.

Recomendação registrada: opção 2 para o MVP, porque o público-alvo são consumidores (contas pessoais) e o sinal mais forte de gosto está nos pins salvos.

## Consequências

- Positivas: o usuário nunca entrega a senha; o acesso pode ser revogado por ele a qualquer momento no próprio provedor.
- Negativas: dependência das políticas das plataformas, que podem mudar ou encerrar APIs (como aconteceu com o Instagram).

## Alternativas consideradas

- **Raspagem de páginas (scraping):** descartada; viola os termos de uso das plataformas e é frágil.
- **Fluxo implícito (token no fragmento da URL):** descartado; está desaconselhado pelo RFC 9700 porque expõe o token ao navegador.
- **PKCE:** recomendado também para clientes confidenciais pelo RFC 9700; é um próximo passo de reforço, junto com o `state`.
