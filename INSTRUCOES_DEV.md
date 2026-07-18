# Fluxo de desenvolvimento — Promos Radar Web

Este projeto vive em **dois lugares** por um motivo específico, e os dois não
sincronizam automaticamente entre si. Seguir esta ordem sempre:

- **`G:\Meu Drive\VS Code\promos-radar-web`** — código fonte, tem `.git`,
  sincroniza com o GitHub (`Murilesco/promos-radar-web`). É aqui que a
  verdade do projeto mora.
- **`C:\promos-radar-web-nm`** — cópia de trabalho com `node_modules` e
  `.next`. Fica fora do Google Drive de propósito: o Drive trava/congela com
  o volume de arquivos do `node_modules` e do cache do Next.js.

## Ordem de trabalho

1. **Sempre editar os arquivos em `G:\Meu Drive\VS Code\promos-radar-web`.**
   Nunca editar direto em `C:\promos-radar-web-nm` — essa cópia é descartável
   e pode ser sobrescrita a qualquer momento pelo passo 2.

2. **Para testar, sincronizar antes de rodar:**
   ```powershell
   robocopy "G:\Meu Drive\VS Code\promos-radar-web" C:\promos-radar-web-nm /E /XD node_modules .next .git
   ```

3. **Para rodar o app:**
   ```powershell
   cd C:\promos-radar-web-nm
   npm run dev
   ```
   Se instalar alguma dependência nova (`npm install algum-pacote`), rode o
   install em `C:\promos-radar-web-nm` (onde vive o `node_modules`), mas
   depois **copie o `package.json` e o `package-lock.json` de volta** para
   `G:\...\promos-radar-web` — o robocopy do passo 2 só copia de G: pra C:,
   nunca o contrário.

4. **Para commitar e subir:**
   ```powershell
   cd "G:\Meu Drive\VS Code\promos-radar-web"
   git add .
   git commit -m "..."
   git push
   ```

## Por que não dá pra automatizar 100%

O robocopy do passo 2 é de mão única (G: → C:). Qualquer arquivo criado ou
editado direto em `C:\promos-radar-web-nm` (inclusive `package.json` após um
`npm install`) precisa ser copiado manualmente de volta para `G:\...` antes do
commit, senão o `git status` em G: nunca vai ver essa mudança.

## Cuidado com o `.env.local`

O robocopy do passo 2 **também sobrescreve o `.env.local`** de C: com o de
G: (ele não está na lista de exclusão). Isso já causou um bug real: uma
variável nova (`SUPABASE_SERVICE_ROLE_KEY`) foi adicionada só em C: pra
testar, e o próximo robocopy apagou ela, quebrando as rotas que dependiam
dela (`supabaseKey is required`).

**Regra:** toda variável de ambiente nova precisa ser adicionada em
`G:\...\promos-radar-web\.env.local` (não só em C:), mesmo que você só tenha
testado a partir de C:. É esse arquivo que sobrevive aos próximos syncs.

## Problema conhecido: autenticação do GitHub

Se `git push` der `403 Permission denied`, o Windows Credential Manager está
autenticado com a conta errada. O repositório é do usuário **Murilesco**.
Para trocar a credencial:

```powershell
cmdkey /delete:git:https://github.com
```

Depois rode `git push` de novo — ele vai abrir o navegador pra logar com a
conta correta.
