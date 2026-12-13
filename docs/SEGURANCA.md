# Segurança e proteção de dados

> Documento de segurança · versão 0.1 · dezembro de 2026

## 1. Ativos a proteger

| Ativo | Por que importa |
|---|---|
| `client_secret` do Pinterest e da Meta | Quem tem o segredo pode se passar pelo aplicativo |
| *Access tokens* e *refresh tokens* dos usuários | Dão acesso às contas e imagens dos usuários |
| Imagens coletadas e seus embeddings | Dados pessoais; podem revelar gostos, rotina e terceiros |
| Identificador de sessão | Quem o rouba age como o usuário na API |

## 2. Modelo de ameaças (STRIDE resumido)

| Ameaça | Categoria STRIDE | Mitigação | Estado |
|---|---|---|---|
| CSRF no login: atacante faz a vítima concluir um login com o código dele | Falsificação (Spoofing) | `state` aleatório, uso único, 10 min, comparação em tempo constante | Implementado |
| Vazamento do token pela resposta HTTP, histórico ou extensões | Divulgação de informação | Token só no servidor; resposta sem token | Implementado |
| Roubo do cookie de sessão por XSS | Divulgação de informação | Cookie `HttpOnly` | Implementado |
| Cookie trafegando sem cifra | Divulgação de informação | `Secure` em produção, HTTPS obrigatório | Implementado (depende de TLS na borda) |
| Segredos versionados no Git | Divulgação de informação | `.env` no `.gitignore`; só `.env.example` vazio no repositório | Implementado |
| Logs com dados sensíveis | Divulgação de informação | Erros do provedor registram só status e mensagem, não o corpo | Implementado |
| Força bruta ou abuso das rotas | Negação de serviço | Limite de requisições (ex.: `express-rate-limit` ou no *ingress*) | Pendente |
| Interceptação do código de autorização | Falsificação | PKCE (RFC 7636), recomendado pelo RFC 9700 | Pendente |
| Tokens em memória sem cifra | Divulgação de informação | Persistir cifrado com chave em KMS/Vault | Pendente (quando houver banco) |

## 3. Falhas corrigidas em dezembro de 2026

### F1. Access token devolvido ao navegador

- **Antes:** ``res.send(`Instagram login OK. Token: ${accessToken}, UserID: ${userId}`)``. O token aparecia na página, ficava no histórico e podia ser lido por qualquer extensão ou script.
- **Depois:** o token é guardado em `session.tokens[provedor]`, no servidor. A página só diz "conectado". A rota `/api/conexoes` responde `{ "pinterest": true }`, sem o token.
- **Por quê:** princípio do menor privilégio e recomendação do RFC 9700 de não expor tokens ao *user agent* quando o cliente é confidencial.
- **Teste:** `backend/test/app.test.js` confere que o texto da resposta não contém o token.

### F2. `state` fixo no OAuth do Pinterest

- **Antes:** `&state=randomString123`, sem geração nem conferência. Na prática, sem proteção contra CSRF (RFC 6749, seção 10.12). O Instagram nem enviava `state`.
- **Depois:** `createState` gera 32 bytes aleatórios por login e guarda na sessão; `consumeState` exige o mesmo valor, dentro do prazo, uma única vez, para o mesmo provedor.
- **Teste:** `backend/test/oauthState.test.js` e `app.test.js` confirmam que `randomString123` é recusado com 403 **antes** de qualquer chamada ao provedor.

### F3. Autenticação do aplicativo na API v5 do Pinterest

- **Antes:** `client_id` e `client_secret` iam num corpo JSON.
- **Depois:** HTTP Basic no cabeçalho `Authorization` e corpo `application/x-www-form-urlencoded`, como a API exige. É uma correção de funcionamento que também evita o segredo no corpo da requisição.

## 4. LGPD (Lei nº 13.709/2018)

### 4.1 Natureza dos dados

- As imagens que o usuário salva ou publica são **dados pessoais** (art. 5º, I): revelam preferências e podem mostrar o próprio usuário, a casa dele e outras pessoas.
- Os **embeddings** derivados dessas imagens continuam sendo dados pessoais enquanto estiverem ligados a um usuário identificável.
- **Atenção ao nome "YourFace":** o sistema **não deve** fazer reconhecimento facial. Se fizer, o vetor de rosto passa a ser **dado biométrico, dado pessoal sensível** (art. 5º, II, e art. 11), com exigências bem mais rígidas. O pipeline proposto compara estilo visual de objetos, não identidade de pessoas.

### 4.2 Base legal e consentimento

- Base legal: **consentimento** (art. 7º, I), livre, informado e para finalidade determinada (art. 8º). O texto de consentimento deve dizer: quais imagens serão lidas, para quê (recomendar produtos nesta loja), por quanto tempo e como revogar.
- A autorização no Pinterest ou no Instagram concede acesso técnico; ela **não substitui** o consentimento do YourFace, que deve ser registrado com data (`consentimento_em` no modelo de dados).

### 4.3 Princípios aplicados ao desenho (art. 6º)

| Princípio | Como o desenho atende |
|---|---|
| Finalidade | Imagens usadas só para recomendação; nada de revenda nem de treino de modelo sem novo consentimento |
| Necessidade (minimização) | Escopos mínimos de leitura; imagem original descartada depois de vetorizada; guardar só o vetor |
| Segurança | Tokens no servidor, cookies `HttpOnly`/`Secure`, TLS, segredos fora do código |
| Transparência | Rota `/api/conexoes` e, no futuro, tela com o que foi coletado |

### 4.4 Retenção e direitos do titular (art. 18)

- **Retenção proposta:** embeddings expiram após 90 dias sem uso, ou imediatamente se o usuário revogar.
- **Exclusão:** um único pedido deve apagar sessão, tokens, imagens temporárias e embeddings. Esse é um dos motivos para considerar o pgvector ([ADR 0004](adr/0004-banco-vetorial.md)): a exclusão vira um `DELETE` transacional.
- **Revogação:** `POST /auth/logout` já apaga a sessão e os tokens em memória; a revogação no provedor fica a cargo do usuário nas configurações do Pinterest ou do Instagram.

### 4.5 Terceiros nas imagens

Imagens podem conter pessoas que não consentiram. Mitigação proposta: não armazenar a imagem original, não extrair atributos de pessoas e usar o vetor apenas para comparar estilo de produtos.

## 5. Referências

- HARDT, D. *RFC 6749: The OAuth 2.0 Authorization Framework*. IETF, 2012.
- SAKIMURA, N. et al. *RFC 7636: Proof Key for Code Exchange (PKCE)*. IETF, 2015.
- LODDERSTEDT, T. et al. *RFC 9700: Best Current Practice for OAuth 2.0 Security*. IETF, 2025.
- OWASP. *Session Management Cheat Sheet*.
- BRASIL. *Lei nº 13.709/2018 (LGPD)*, arts. 5º, 6º, 7º, 8º, 11 e 18.
