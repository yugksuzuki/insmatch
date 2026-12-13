# YourFace (insmatch): recomendação visual de produtos a partir do gosto do usuário

> Repositório `insmatch` · MVP · Node.js 22 + Express 5 · Licença MIT

## 1. Problema

Lojas virtuais recomendam produtos a partir do que o cliente já fez **dentro da loja** (cliques, compras, carrinho). Um visitante novo não tem esse histórico, e a recomendação começa "no escuro" (problema de *cold start*).

Ao mesmo tempo, esse mesmo visitante já mostrou o próprio gosto visual em outros lugares: as imagens que ele salva no Pinterest e publica no Instagram. O YourFace propõe usar essas imagens, **com o consentimento explícito do usuário**, para recomendar produtos visualmente parecidos no e-commerce, por exemplo numa loja Shopify.

## 2. Visão geral da solução

1. O usuário entra com Pinterest ou Instagram por OAuth 2.0 e autoriza a leitura das suas imagens.
2. O backend coleta as imagens autorizadas.
3. Um modelo de visão (CLIP) transforma cada imagem em um vetor numérico (*embedding*).
4. Os produtos da loja passam pelo mesmo modelo e ficam num índice vetorial.
5. A recomendação é uma busca por vizinhos mais próximos (similaridade de cosseno) entre o gosto do usuário e o catálogo.
6. Um widget embutido na loja mostra os produtos recomendados.

A arquitetura completa, com diagramas, está em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## 3. Estado atual

| Componente | Estado | Onde |
|---|---|---|
| Login OAuth 2.0 com Pinterest (API v5) | Implementado | `backend/src/app.js` |
| Login OAuth 2.0 com Instagram | Implementado contra a Basic Display API, **desativada pela Meta em 04/12/2024**; precisa migrar | `backend/src/app.js`, [ADR 0002](docs/adr/0002-oauth2-instagram-pinterest.md) |
| Sessão no servidor e proteção do `state` (CSRF) | Implementado e testado | `backend/src/session.js`, `backend/src/oauthState.js` |
| Testes automatizados da API | Implementado (`node:test`, sem chamadas externas) | `backend/test/` |
| Página de login | Implementada (HTML + JavaScript puro) | `frontend/` |
| Dockerfile e CI | Implementados | `backend/Dockerfile`, `.github/workflows/ci.yml` |
| Coleta das imagens após o login | Planejado | [ARQUITETURA, seção 5](docs/ARQUITETURA.md#5-pipeline-de-ia-planejado) |
| Vetorização com CLIP e índice vetorial | Planejado neste repositório. Segundo o autor, essa frente foi conduzida por dois desenvolvedores de IA sob sua liderança; esse código **não está** neste repositório público | [ADR 0003](docs/adr/0003-embeddings-com-clip.md), [ADR 0004](docs/adr/0004-banco-vetorial.md) |
| Widget de recomendação no e-commerce | Planejado | [ARQUITETURA](docs/ARQUITETURA.md) |

## 4. Estrutura do repositório

```
insmatch/
├── backend/                 API Node.js (Express)
│   ├── server.js            ponto de entrada: lê o .env e sobe o servidor
│   ├── src/
│   │   ├── app.js           rotas: OAuth, /health, /api/conexoes, /auth/logout
│   │   ├── session.js       sessão no servidor (cookie HttpOnly com id aleatório)
│   │   └── oauthState.js    geração e validação do parâmetro state
│   ├── test/                testes com node:test
│   ├── Dockerfile
│   └── package.json
├── frontend/                página de login (HTML + JavaScript)
├── docs/
│   ├── ARQUITETURA.md       visão de arquitetura, diagramas e fluxo de dados
│   ├── SEGURANCA.md         ameaças, falhas corrigidas e LGPD
│   ├── DEVOPS.md            contêiner, variáveis, CI e implantação
│   └── adr/                 registros de decisão de arquitetura
├── .github/workflows/ci.yml pipeline de integração contínua
└── .env.example             modelo das variáveis de ambiente
```

## 5. Como executar localmente

Pré-requisitos: Node.js 20 ou superior e aplicativos de desenvolvedor criados no Pinterest e na Meta, com as URLs de retorno do `.env.example` cadastradas.

```bash
git clone https://github.com/yugksuzuki/insmatch.git
cd insmatch/backend
npm install
cp ../.env.example .env   # preencha CLIENT_ID e CLIENT_SECRET
npm start                 # http://localhost:3001
```

Depois abra `frontend/index.html` no navegador e clique em um dos botões de login.

| Rota | Método | O que faz |
|---|---|---|
| `/auth/pinterest`, `/auth/instagram` | GET | Cria a sessão, gera o `state` e redireciona para o provedor |
| `/auth/<provedor>/callback` | GET | Confere o `state`, troca o código pelo token e guarda o token **só no servidor** |
| `/api/conexoes` | GET | Diz quais contas estão conectadas (`true`/`false`), sem expor tokens |
| `/auth/logout` | POST | Apaga a sessão e o cookie |
| `/health` | GET | Sonda de saúde para Docker e Kubernetes |

## 6. Testes

```bash
cd backend
npm test
```

Os testes sobem a API numa porta livre e usam um cliente HTTP falso, então não chamam o Instagram nem o Pinterest. Eles verificam que um `state` fixo como `randomString123` é recusado, que o callback sem sessão é recusado e que o token nunca aparece na resposta enviada ao navegador.

## 7. Documentação técnica

- [Arquitetura](docs/ARQUITETURA.md): contexto, componentes, sequência do login e pipeline de IA.
- [Decisões de arquitetura (ADRs)](docs/adr/README.md): por que Node/Express, OAuth 2.0, CLIP, banco vetorial e sessão no servidor.
- [Segurança e LGPD](docs/SEGURANCA.md): modelo de ameaças, falhas corrigidas e tratamento de dados pessoais.
- [DevOps](docs/DEVOPS.md): contêiner, variáveis de ambiente, CI e implantação em Kubernetes.

## 8. Licença

MIT © 2025 Guilherme Keidi Suzuki. Veja [LICENSE](LICENSE).
