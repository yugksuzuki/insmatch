# ADR 0001: Node.js + Express na API, IA em serviço separado

- **Status:** Aceita
- **Data:** 2025-04 (registrada em 2026-12)

## Contexto

A API do MVP tem três responsabilidades: conduzir o login OAuth, guardar a sessão e, no futuro, servir recomendações ao widget. São operações curtas, dominadas por entrada e saída de rede (chamadas HTTP aos provedores), e não por processamento pesado. Já a vetorização de imagens exige bibliotecas de aprendizado de máquina que vivem no ecossistema Python (PyTorch, Hugging Face Transformers, `open_clip`).

## Decisão

- A API é escrita em **Node.js com Express**: o modelo de laço de eventos lida bem com muitas requisições de rede simultâneas, e a mesma linguagem do widget (JavaScript) reduz troca de contexto da equipe.
- A **vetorização roda num serviço separado em Python**, alimentado por uma fila de jobs. A API nunca executa o modelo dentro da requisição do usuário.

## Consequências

- Positivas: API leve e rápida de subir; o worker de IA escala de forma independente (inclusive com GPU); uma falha no modelo não derruba o login.
- Negativas: dois *runtimes* para manter, um contrato entre eles (formato do job e do vetor) e uma fila como peça extra de infraestrutura.

## Alternativas consideradas

- **Tudo em Python (FastAPI):** um só *runtime*, mas mistura a carga de rede da API com a carga de CPU/GPU do modelo no mesmo processo.
- **Rodar o modelo no Node (ONNX Runtime ou transformers.js):** possível para inferência, mas com menos suporte e menos exemplos para o CLIP do que em Python.
