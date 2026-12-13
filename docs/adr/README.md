# Registros de decisão de arquitetura (ADRs)

Cada ADR registra **uma** decisão relevante: o contexto em que foi tomada, a decisão, as consequências e as alternativas descartadas (formato de Nygard, 2011). ADRs não são reescritas; quando uma decisão muda, cria-se uma nova ADR que substitui a anterior.

| Nº | Decisão | Status |
|---|---|---|
| [0001](0001-node-express-na-api.md) | Node.js + Express na API; IA em serviço separado | Aceita |
| [0002](0002-oauth2-instagram-pinterest.md) | OAuth 2.0 Authorization Code com Pinterest e Instagram | Aceita, com revisão pendente (Instagram) |
| [0003](0003-embeddings-com-clip.md) | Embeddings de imagem com CLIP | Proposta |
| [0004](0004-banco-vetorial.md) | Índice vetorial: Pinecone/FAISS, com pgvector como alternativa | Proposta |
| [0005](0005-sessao-no-servidor.md) | Sessão no servidor; token nunca vai ao navegador | Aceita |

Status possíveis: **Proposta** (desenhada, ainda não implementada neste repositório), **Aceita** (refletida no código), **Substituída** (trocada por uma ADR mais nova).
