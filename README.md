# YourFace – Recomendador Visual com Instagram/Pinterest

YourFace é um app que permite a recomendação de produtos em e-commerces com base em imagens que o usuário salvou ou curtiu no Instagram e Pinterest. A recomendação é feita por similaridade visual utilizando IA.

## 🎯 Funcionalidades do MVP

- Login com Instagram ou Pinterest via OAuth
- Captura de imagens salvas pelo usuário
- Armazenamento seguro das imagens
- Vetorização com CLIP (OpenAI) ou modelo similar
- Recomendação de produtos semelhantes às imagens
- Widget embutível no e-commerce

## 📁 Estrutura do Projeto

yourface/
├── frontend/           # Widget HTML/JS para login e recomendações
├── backend/            # API Node.js com rotas de OAuth
├── .env.example        # Variáveis de ambiente
├── README.md

## 🚀 Como executar localmente

1. Clone o repositório:

```bash
git clone https://github.com/seu-usuario/yourface.git
cd yourface
```

2. Instale dependências do backend:

```bash
cd backend
npm install
```

3. Crie um arquivo `.env` com suas chaves:

INSTAGRAM_CLIENT_ID=
INSTAGRAM_CLIENT_SECRET=
INSTAGRAM_REDIRECT_URI=
PINTEREST_CLIENT_ID=
PINTEREST_CLIENT_SECRET=
PINTEREST_REDIRECT_URI=

4. Rode o backend localmente:

```bash
node server.js
```

5. Abra o frontend:

```bash
cd ../frontend
# Abra index.html no navegador
```

## 🔐 API de Terceiros

- Instagram Graph API
- Pinterest API
- HuggingFace Transformers

## 📦 Tecnologias

- Node.js + Express
- HTML + JavaScript
- OAuth 2.0
- AWS S3 ou Firebase
- CLIP + FAISS / Pinecone
- Railway / Render

## 📄 Licença

MIT License © 2025 Guilherme (YourFace)
