# Frontend principal

Este é o frontend publicado pela configuração atual do Vercel. A nova direção visual foi integrada aqui sem remover as rotas e alterações locais existentes, incluindo `/teste-v2`.

## Executar localmente

Em um terminal na raiz do repositório, inicie a API:

```powershell
vercel dev --listen 3000
```

Em outro terminal:

```powershell
cd frontend
npm install
npm run dev
```

Abra `http://localhost:5173`. A Biblioteca depende da API local em `localhost:3000`.

## Imagens do compêndio

Use arquivos `.webp`, `.png`, `.jpg` ou `.jpeg` em `public/assets/compendio/<colecao>/<id>.<extensao>`. O ID é a chave exata do registro no catálogo. Consulte a tabela de coleções e os exemplos em [../IMAGE.md](../IMAGE.md). As ilustrações aparecem no detalhe depois de selecionar um registro, não nos cartões.

## Deploy

Mantenha o diretório raiz do repositório como Root Directory no Vercel: `vercel.json` constrói esta pasta e também publica a API. Configure no projeto Vercel as variáveis de ambiente `VITE_FIREBASE_*` usadas pelo frontend.

`frontend-novo` permanece no repositório como referência e não é a pasta de build do deploy.
