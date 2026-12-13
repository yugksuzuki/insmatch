# DevOps: contêiner, configuração, CI e implantação

> Documento de operação · versão 0.1 · dezembro de 2026
> Convenção: **[no repositório]** existe e está versionado; **[exemplo]** é desenho de implantação ainda não aplicado.

## 1. Princípios

A API segue os princípios do *Twelve-Factor App* que mais pesam aqui:

| Fator | Aplicação no projeto |
|---|---|
| III. Configuração | Toda configuração vem de variáveis de ambiente (`.env` só em desenvolvimento) |
| VI. Processos | Processo sem estado em disco; a sessão em memória é a exceção conhecida (seção 6) |
| VII. Port binding | A API expõe HTTP na porta `PORT` (padrão 3001) |
| IX. Descartabilidade | Sobe em menos de um segundo; pode ser reiniciada a qualquer momento |
| XI. Logs | Escreve em `stdout`/`stderr`; quem coleta é a plataforma |

## 2. Variáveis de ambiente

| Variável | Obrigatória | Exemplo | Uso |
|---|---|---|---|
| `PORT` | Não | `3001` | Porta HTTP |
| `NODE_ENV` | Sim em produção | `production` | Liga o cookie `Secure` |
| `PINTEREST_CLIENT_ID` | Sim | — | Identificação do app no Pinterest |
| `PINTEREST_CLIENT_SECRET` | Sim | — | **Segredo.** Nunca no Git nem na imagem |
| `PINTEREST_REDIRECT_URI` | Sim | `https://api.exemplo.com/auth/pinterest/callback` | Deve ser idêntica à cadastrada no Pinterest |
| `INSTAGRAM_CLIENT_ID` | Enquanto o Instagram existir | — | Ver [ADR 0002](adr/0002-oauth2-instagram-pinterest.md) |
| `INSTAGRAM_CLIENT_SECRET` | Idem | — | **Segredo** |
| `INSTAGRAM_REDIRECT_URI` | Idem | — | — |

Ao subir, `server.js` avisa no log quais variáveis obrigatórias estão faltando.

## 3. Contêiner [no repositório]

Arquivo: `backend/Dockerfile`.

| Decisão | Motivo |
|---|---|
| Base `node:22-alpine` | Imagem pequena; Node 22 é versão LTS |
| `COPY package*.json` antes do código | Aproveita o cache de camadas: dependências só reinstalam se mudarem |
| `npm ci --omit=dev` | Instalação reprodutível pelo `package-lock.json`, sem dependências de desenvolvimento |
| `USER node` | O processo não roda como root |
| `HEALTHCHECK` em `/health` | O Docker sabe se a API está respondendo |
| `.dockerignore` sem `.env`, `test` e `node_modules` | Nenhum segredo nem arquivo desnecessário entra na imagem |

```bash
cd backend
docker build -t yourface-backend:local .
docker run --rm -p 3001:3001 --env-file .env yourface-backend:local
curl http://localhost:3001/health   # {"status":"ok"}
```

Observação: o `docker build` é executado pela CI a cada *push* (seção 4); não foi executado na máquina em que esta documentação foi escrita.

## 4. Integração contínua

### 4.1 GitHub Actions [no repositório]

Arquivo: `.github/workflows/ci.yml`. A cada *push* na `main` e em cada *pull request*:

1. `npm ci` com cache das dependências;
2. `npm test` (testes de `state`, sessão e callbacks, sem chamadas externas);
3. `docker build` da imagem (sem publicar).

### 4.2 Equivalente em GitLab CI com Harbor [exemplo]

Para um ambiente corporativo com GitLab e registro Harbor, o mesmo pipeline ficaria assim (as variáveis `HARBOR_*` são variáveis protegidas e mascaradas do projeto no GitLab):

```yaml
stages: [test, build, deploy]

test:
  stage: test
  image: node:22-alpine
  script:
    - cd backend
    - npm ci
    - npm test

build:
  stage: build
  image: docker:27
  services: [docker:27-dind]
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
  script:
    - echo "$HARBOR_PASSWORD" | docker login "$HARBOR_HOST" -u "$HARBOR_USER" --password-stdin
    - docker build -t "$HARBOR_HOST/yourface/backend:$CI_COMMIT_SHORT_SHA" backend
    - docker push "$HARBOR_HOST/yourface/backend:$CI_COMMIT_SHORT_SHA"

deploy_hml:
  stage: deploy
  environment: homologacao
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
  script:
    - echo "atualiza a tag da imagem no repositório GitOps (ex.: ArgoCD) para $CI_COMMIT_SHORT_SHA"
```

Produção entraria como etapa manual (`when: manual`) depois da homologação, com aprovação registrada.

## 5. Implantação em Kubernetes [exemplo]

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: yourface-backend
spec:
  replicas: 1            # 1 enquanto a sessão estiver em memória (seção 6)
  selector:
    matchLabels: { app: yourface-backend }
  template:
    metadata:
      labels: { app: yourface-backend }
    spec:
      securityContext:
        runAsNonRoot: true
      containers:
        - name: api
          image: harbor.exemplo.com/yourface/backend:abc1234
          ports: [{ containerPort: 3001 }]
          env:
            - { name: NODE_ENV, value: production }
          envFrom:
            - secretRef: { name: yourface-oauth }   # CLIENT_ID, SECRET, REDIRECT_URI
          readinessProbe:
            httpGet: { path: /health, port: 3001 }
          livenessProbe:
            httpGet: { path: /health, port: 3001 }
            initialDelaySeconds: 5
          resources:
            requests: { cpu: 50m, memory: 64Mi }
            limits: { memory: 256Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: yourface-backend
spec:
  selector: { app: yourface-backend }
  ports: [{ port: 80, targetPort: 3001 }]
```

O TLS termina no *ingress*, o que garante o HTTPS exigido pelo cookie `Secure`. Os segredos vêm de um `Secret` (idealmente sincronizado de um cofre, como Vault ou External Secrets), nunca do manifesto versionado.

## 6. Escalabilidade e próximos passos

| Item | Situação | Próximo passo |
|---|---|---|
| Sessão em memória | Exige 1 réplica | Redis com TTL; depois `replicas: 2+` e HPA por CPU |
| Worker de IA | Não existe ainda | Deployment separado (Python), consumindo fila (Redis Streams, RabbitMQ ou SQS); nó com GPU opcional |
| Observabilidade | Logs em texto | Logs JSON, métricas Prometheus (latência, erros por provedor) e traces OpenTelemetry |
| Limite de requisições | Ausente | No *ingress* ou com `express-rate-limit` |
| Dependências | Fixadas pelo `package-lock.json` | `npm audit` e Dependabot/Renovate na CI |
