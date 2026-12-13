# ADR 0004: Índice vetorial (Pinecone/FAISS, com pgvector como alternativa)

- **Status:** Proposta (não implementada neste repositório)
- **Data:** 2025-04 (registrada em 2026-12)

## Contexto

A recomendação é uma busca de vizinhos mais próximos (kNN) entre o vetor de gosto do usuário e milhares ou milhões de vetores de produtos. Comparar com todos (força bruta) cresce linearmente com o catálogo; índices aproximados (ANN, como HNSW ou IVF) trocam um pouco de precisão por muita velocidade.

## Decisão

- **Protótipo:** FAISS em memória, que é uma biblioteca, não um servidor: ideal para experimentar e medir qualidade.
- **Produção (proposta original):** Pinecone, serviço gerenciado, para não operar infraestrutura de busca vetorial.
- **Alternativa recomendada para reavaliar:** **PostgreSQL com pgvector** (índice HNSW), se o projeto já tiver um Postgres para usuários, consentimentos e produtos.

## Comparação

| Critério | FAISS | Pinecone | pgvector |
|---|---|---|---|
| Tipo | Biblioteca | Serviço gerenciado (SaaS) | Extensão do PostgreSQL |
| Operação | Embutido no worker | Nenhuma (fornecedor opera) | Mesmo banco relacional |
| Filtro por metadados (estoque, loja) | Manual | Nativo | SQL comum (`WHERE`) |
| Consistência com dados relacionais | Não | Não, outro sistema | Sim, mesma transação |
| Exclusão de dados (LGPD) | Reconstruir índice | Chamada à API | `DELETE` comum |
| Custo | Grátis | Pago por uso | Custo do Postgres já existente |
| Escala muito alta (centenas de milhões) | Alta | Alta | Exige mais ajuste |

## Consequências

Com pgvector, o pedido de exclusão de um usuário vira um `DELETE` na mesma transação que apaga o cadastro, o que simplifica a LGPD. Com Pinecone, ganha-se escala sem operação, ao custo de um fornecedor a mais e de dados pessoais derivados (embeddings) fora da infraestrutura própria.
