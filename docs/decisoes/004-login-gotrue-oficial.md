# ADR-004 — Login com o GoTrue oficial (cadastro próprio e «esqueci a senha»)

- **Status:** aceita
- **Contexto:** os projetos que usam este modelo (app de academia, site para pacientes…) precisam de
  cadastro feito pela própria pessoa, confirmação de e-mail e recuperação de senha. Era preciso escolher
  entre (a) escrever um serviço de login próprio ou (b) usar o serviço de autenticação oficial do Supabase
  (imagem GoTrue).
- **Decisão:** usar a imagem oficial **GoTrue** (`supabase/gotrue`), atrás de uma porta única (Caddy)
  junto com a API (PostgREST). O banco guarda o perfil em `public.usuarios` (mesmo `id` de `auth.users`),
  criado por gatilho a cada cadastro, com o papel padrão `usuario`.
- **Por quê:** cadastro, confirmação, recuperação de senha, convite e troca de e-mail já vêm prontos,
  mantidos por terceiros, com correções de segurança. Escrever isso à mão é risco sem ganho.
- **Consequências:**
  - Os tokens são **HS256**, assinados com `JWT_SECRET` (o mesmo segredo vai para o GoTrue e para o PostgREST).
    A conferência local de token no filtro de entrada (fase 3) usa esse segredo, não chaves públicas.
  - `JWT_SECRET` e `SERVICE_ROLE_KEY` são segredos de servidor: nunca no navegador nem no git.
  - Ninguém nasce admin: o primeiro administrador é promovido por SQL/seed (fase 4).
  - Em desenvolvimento, e-mails (confirmação, recuperação) caem no Mailpit local (`http://localhost:54324`).
    Em produção é preciso configurar SMTP real (fase 10).
  - Login com Google e outros provedores é opcional: liga-se por variáveis do GoTrue, sem mudar o código.
- **Alternativa descartada:** serviço próprio (só Google + senha, sem cadastro nem recuperação) — não atende
  pacientes e alunos sem trabalho extra.
