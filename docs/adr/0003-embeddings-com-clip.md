# ADR 0003: Embeddings de imagem com CLIP

- **Status:** Proposta (não implementada neste repositório)
- **Data:** 2025-04 (registrada em 2026-12)

## Contexto

Para comparar o gosto do usuário com o catálogo, as duas coisas precisam estar no mesmo espaço numérico. Treinar um modelo próprio exigiria um conjunto rotulado que o projeto não tem.

## Decisão

Usar o **CLIP** (Radford et al., 2021), modelo pré-treinado em cerca de 400 milhões de pares imagem-texto, como extrator de características. Ponto de partida: **ViT-B/32**, que gera vetores de 512 dimensões. Os vetores são normalizados (norma L2 = 1), para que o produto interno seja a similaridade de cosseno.

## Consequências

- Positivas: funciona sem treino (*zero-shot*); o mesmo modelo serve para imagens do usuário e dos produtos; como o CLIP também codifica texto, abre caminho para busca por descrição ("vestido floral").
- Negativas: custo de inferência (GPU acelera muito); o modelo pode não captar detalhes finos de um nicho (por exemplo, tipo de tecido) e carrega vieses do conjunto de treino.
- Ajuste fino (*fine-tuning*) com dados do domínio fica como evolução, quando houver interações reais para rotular.

## Alternativas consideradas

- **CNN treinada no ImageNet (ex.: ResNet-50):** captura forma e textura, mas o espaço não é alinhado com texto.
- **Modelos mais recentes (SigLIP, OpenCLIP maiores):** melhor qualidade em geral, com vetores maiores e mais custo; podem substituir o ViT-B/32 sem mudar a arquitetura.
