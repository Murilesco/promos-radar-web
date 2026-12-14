# Fluxo de desenvolvimento — Promos Radar Web

O site vive em **uma única pasta**: `C:\Users\muril\Projetos\promos-radar\web` (subpasta do
pipeline Python `C:\Users\muril\Projetos\promos-radar`, que a ignora via `.gitignore`).

- Tem `.git` próprio, sincronizado com o GitHub (`Murilesco/promos-radar-web`).
- Tem `.vercel/` (projeto linkado) e `node_modules` locais.
- Fica fora do Google Drive de propósito: o Drive trava/congela com o volume
  de arquivos do `node_modules` e do cache do Next.js.

> Até dez/2026 o projeto era dividido entre `G:\Meu Drive\VS Code\promos-radar-web`
> (git) e `C:\promos-radar-web-nm` (node_modules), sincronizados por robocopy.
> Esse fluxo foi aposentado — não recriar essas pastas.

## Ordem de trabalho

1. **Editar e rodar:**
   ```powershell
   cd C:\Users\muril\Projetos\promos-radar\web
   npm run dev
   ```

2. **Commitar e subir:**
   ```powershell
   git add .
   git commit -m "..."
   git push
   ```

3. **Deploy em produção:**
   ```powershell
   npx vercel --prod
   ```

## Cuidado com o `.env.local`

O `.env.local` não é versionado. Toda variável nova (ex:
`SUPABASE_SERVICE_ROLE_KEY`) precisa ser adicionada nele **e** nas
variáveis de ambiente do projeto na Vercel, senão as rotas que dependem dela
quebram em produção (`supabaseKey is required`).

## Problema conhecido: autenticação do GitHub

Se `git push` der `403 Permission denied`, o Windows Credential Manager está
autenticado com a conta errada. O repositório é do usuário **Murilesco**.
Para trocar a credencial:

```powershell
cmdkey /delete:git:https://github.com
```

Depois rode `git push` de novo — ele vai abrir o navegador pra logar com a
conta correta.
