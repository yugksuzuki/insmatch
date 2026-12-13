# Arquitetura do YourFace (insmatch)

> Documento de arquitetura · versão 0.1 · dezembro de 2026
> Convenção: **[implementado]** indica o que existe neste repositório; **[planejado]** indica o desenho proposto que ainda não está no código público.

## 1. Objetivo e escopo

Este documento descreve a arquitetura do YourFace em três níveis, inspirados no modelo C4 (Brown, 2018): contexto, contêineres e fluxos principais. O objetivo é deixar explícito o que já foi construído, o que foi desenhado e por quê. As decisões em si estão registradas como ADRs em [docs/adr/](adr/README.md).

## 2. Requisitos que guiam o desenho

| Código | Requisito | Tipo |
|---|---|---|
| RF1 | Autenticar o usuário com Pinterest e Instagram via OAuth 2.0 | Funcional |
| RF2 | Coletar somente as imagens que o usuário autorizou | Funcional |
| RF3 | Recomendar produtos do catálogo por similaridade visual | Funcional |
| RF4 | Exibir as recomendações num widget dentro da loja | Funcional |
| RNF1 | Nenhum token de acesso pode chegar ao navegador | Segurança |
| RNF2 | Tratamento de dados pessoais conforme a LGPD (consentimento, finalidade, exclusão) | Conformidade |
| RNF3 | A API deve ser *stateless* em relação ao contêiner para escalar horizontalmente (meta; ver seção 7) | Escalabilidade |
| RNF4 | Recomendação em menos de 300 ms no widget (meta de projeto, não medida) | Desempenho |

## 3. Diagrama de contexto

```mermaid
flowchart LR
    U([Usuário da loja])
    L[Loja virtual<br/>ex.: Shopify]
    YF[[YourFace]]
    P[(Pinterest API v5)]
    I[(Instagram / Meta)]

    U -- navega e vê recomendações --> L
    L -- widget embutido --> YF
    U -- autoriza acesso às imagens --> YF
    YF -- OAuth 2.0 + leitura de pins --> P
    YF -- OAuth 2.0 + leitura de mídias --> I
    YF -- importa catálogo --> L
```

## 4. Diagrama de contêineres

```mermaid
flowchart TB
    subgraph Navegador
        FE[Frontend / widget<br/>HTML + JS<br/><i>implementado: login</i>]
    end

    subgraph YourFace
        API[API Node.js + Express<br/><i>implementado</i>]
        SES[(Sessões<br/>memória hoje, Redis depois)]
        Q[[Fila de jobs<br/><i>planejado</i>]]
        W[Worker de IA<br/>Python + CLIP<br/><i>planejado</i>]
        OBJ[(Armazenamento de objetos<br/>S3 / Firebase<br/><i>planejado</i>)]
        VDB[(Índice vetorial<br/>Pinecone, FAISS ou pgvector<br/><i>planejado</i>)]
    end

    FE -- HTTPS, cookie HttpOnly --> API
    API --- SES
    API -- publica job de coleta --> Q
    Q --> W
    W -- imagens temporárias --> OBJ
    W -- embeddings --> VDB
    API -- consulta kNN --> VDB
```

Por que separar a API do worker de IA: a API responde a pedidos curtos e precisa de baixa latência; a vetorização é pesada, pode usar GPU e roda melhor em Python, onde está o ecossistema do CLIP. A fila desacopla os dois, absorve picos e permite reprocessar um job que falhou (ver [ADR 0001](adr/0001-node-express-na-api.md)).

## 5. Fluxos principais

### 5.1 Login OAuth 2.0 com proteção de `state` [implementado]

Fluxo *Authorization Code* (RFC 6749, seção 4.1) com as recomendações de segurança do RFC 9700.

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuário
    participant FE as Frontend
    participant API as API YourFace
    participant S as Sessão (servidor)
    participant P as Provedor (Pinterest)

    U->>FE: clica em "Login com Pinterest"
    FE->>API: GET /auth/pinterest
    API->>S: cria sessão e guarda state aleatório (10 min)
    API-->>U: 302 para o Pinterest + cookie yf_sid (HttpOnly)
    U->>P: autoriza o acesso
    P-->>U: 302 para /callback?code=...&state=...
    U->>API: GET /auth/pinterest/callback (com cookie)
    API->>S: confere e consome o state (uso único)
    alt state inválido, ausente ou expirado
        API-->>U: 403, nada é chamado no provedor
    else state válido
        API->>P: POST /v5/oauth/token (HTTP Basic + code)
        P-->>API: access_token, refresh_token
        API->>S: guarda os tokens na sessão
        API-->>U: "Pinterest conectado" (sem token na resposta)
    end
```

Pontos que a banca pode questionar:

- **Por que o `state` fica no servidor e não num cookie?** Assim o navegador só carrega um identificador opaco. O valor do `state` e os tokens nunca saem do servidor.
- **Por que uso único?** Um `state` reaproveitável permitiria repetir um callback capturado.
- **Por que `timingSafeEqual`?** Comparação em tempo constante evita deduzir o valor pelo tempo de resposta.

### 5.2 Coleta das imagens [planejado]

1. Depois do login, a API publica um job `coletar(usuario, provedor)` na fila.
2. O worker usa o token guardado no servidor para listar os pins do usuário (Pinterest, escopo `pins:read`).
3. Cada imagem é baixada, redimensionada para 224×224 (entrada do CLIP) e recebe um hash perceptual para descartar duplicatas.
4. A imagem original não precisa ser guardada depois de vetorizada (minimização de dados, ver [SEGURANCA.md](SEGURANCA.md)).

Limitação conhecida: as APIs da Meta não oferecem acesso a publicações **salvas** ou **curtidas** por terceiros; o máximo é a mídia publicada pela própria conta, e a API atual exige conta profissional. Por isso o Pinterest é a fonte principal do produto (ver [ADR 0002](adr/0002-oauth2-instagram-pinterest.md)).

### 5.3 Pipeline de IA e recomendação [planejado]

```mermaid
flowchart LR
    subgraph OFF["Offline: catálogo da loja"]
        C1[Produtos da loja<br/>API ou webhooks] --> C2[Imagem do produto] --> C3[CLIP<br/>encoder de imagem] --> C4[(Índice vetorial<br/>produtos)]
    end
    subgraph ON["Online: gosto do usuário"]
        U1[Pins autorizados] --> U2[Pré-processamento<br/>224x224, dedup] --> U3[CLIP<br/>encoder de imagem] --> U4[Vetor de gosto<br/>média normalizada]
    end
    U4 -- busca kNN, cosseno --> C4
    C4 --> R1[Top-K candidatos] --> R2[Regras de negócio<br/>estoque, categoria, preço] --> R3[Widget na loja]
```

Decisões do pipeline:

- **Mesmo espaço vetorial:** usuário e produto passam pelo mesmo encoder de imagem do CLIP (Radford et al., 2021), então a distância entre os vetores mede semelhança visual. Vetores normalizados (norma L2 = 1) fazem o produto interno ser igual à similaridade de cosseno.
- **Vetor de gosto:** a primeira versão usa a média dos vetores do usuário. A alternativa é buscar os vizinhos de cada imagem e combinar os resultados, o que preserva gostos diferentes (por exemplo, roupa e decoração) em vez de misturá-los.
- **Reranqueamento:** a similaridade visual sozinha pode recomendar produto sem estoque ou de outra categoria; uma etapa de regras de negócio filtra o top-K antes de exibir.
- **Avaliação:** métricas offline como precisão@K e nDCG@K sobre um conjunto rotulado, e online como taxa de clique no widget (teste A/B).

## 6. Modelo de dados (proposto)

```mermaid
erDiagram
    USUARIO ||--o{ CONEXAO : possui
    USUARIO ||--o{ EMBEDDING_USUARIO : gera
    LOJA ||--o{ PRODUTO : vende
    PRODUTO ||--|| EMBEDDING_PRODUTO : tem
    USUARIO {
        uuid id
        timestamp consentimento_em
        timestamp excluir_em
    }
    CONEXAO {
        uuid usuario_id
        string provedor
        bytes token_cifrado
        timestamp expira_em
    }
    EMBEDDING_USUARIO {
        uuid usuario_id
        string origem_id
        vector vetor_512
    }
    PRODUTO {
        uuid id
        uuid loja_id
        string sku
        bool em_estoque
    }
    EMBEDDING_PRODUTO {
        uuid produto_id
        vector vetor_512
    }
```

O tamanho 512 corresponde ao CLIP ViT-B/32; outro modelo muda a dimensão.

## 7. Atributos de qualidade e limitações atuais

| Atributo | Situação hoje | Caminho |
|---|---|---|
| Escalabilidade | Sessão em memória: funciona com **uma réplica** | Sessão em Redis para várias réplicas ([ADR 0005](adr/0005-sessao-no-servidor.md)) |
| Disponibilidade | Reiniciar o processo desconecta todos os usuários | Mesmo caminho do item acima |
| Segurança | Tokens em memória, sem cifra em repouso | Persistir tokens cifrados (ex.: KMS ou Vault) quando houver banco |
| Observabilidade | Apenas logs no console | Logs estruturados, métricas e traces (OpenTelemetry) |
| Integração Instagram | API desativada em 04/12/2024 | Migrar ou remover ([ADR 0002](adr/0002-oauth2-instagram-pinterest.md)) |

## 8. Referências

- BROWN, S. *The C4 model for visualising software architecture*. 2018. https://c4model.com
- HARDT, D. *RFC 6749: The OAuth 2.0 Authorization Framework*. IETF, 2012.
- LODDERSTEDT, T. et al. *RFC 9700: Best Current Practice for OAuth 2.0 Security*. IETF, 2025.
- NYGARD, M. *Documenting Architecture Decisions*. 2011.
- RADFORD, A. et al. *Learning Transferable Visual Models From Natural Language Supervision* (CLIP). ICML, 2021.
- BRASIL. *Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais)*.
