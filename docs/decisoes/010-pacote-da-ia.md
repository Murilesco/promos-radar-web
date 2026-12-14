# ADR-010 — Pacote da IA: avisos que aconselham, uma única trava, tudo medido

- **Status:** aceita
- **Contexto:** o modelo nasce com a IA como colega de trabalho. Faltava dizer o que ela lê (CLAUDE.md e soul.md), quem a assessora (agentes), o que a avisa na hora certa (ganchos) e como evitar que avisos demais virem ruído.
- **Decisão:**
  1. **`CLAUDE.md` curto** (regras do projeto, com lugares `{{ }}` a preencher) e **`soul.md`** (o jeito de trabalhar: spec com proporção, feedback honesto, português claro). Ficam na raiz porque a trava `guard-claude-md` lê o `CLAUDE.md` de lá.
  2. **Ganchos aconselham; só o do `git push` bloqueia.** Aviso não impede o trabalho (a pessoa pode ter bom motivo); trava é para o que não tem volta (enviar algo para fora). Os avisos de pasta sensível e o bloqueio do push já existiam; o pacote **acrescenta** `lembrete-convencao`, `post-edit-notify` e `pre-compact`, sem alterar os anteriores.
  3. **Convenção por domínio num documento só** (`docs/arquitetura/convencoes-por-dominio.md`), com o gancho apontando a seção certa na hora da escrita. Estar no contexto da conversa não é o mesmo que ser aplicado na hora certa.
  4. **Todo aviso é medido.** Cada disparo vai para um registro fora do repositório (`CLAUDE_AVISOS_DIR` ou `~/.claude/telemetry/`) e `scripts/revisar-avisos.mjs` resume: dispara muito e é sempre relevante → vira trava (com contraprova); nunca dispara → apagar.
  5. **Agentes genéricos sem texto de domínio**, com `description` entre aspas (YAML válido) e teste que valida com `js-yaml`.
- **Alternativas descartadas:** bloquear também as edições sensíveis (atrapalha quem tem motivo e treina a contornar); guardar o registro dentro do repositório (vira ruído versionado e pode conter caminhos locais).
- **Consequências:** o registro mede frequência, não mudança de comportamento (isso é julgamento humano na revisão). Aviso novo deve vir com sua regra identificável (`registrarAviso('gancho', 'regra')`) para o revisor encontrá-lo. O teste do pacote só valida o YAML se o `js-yaml` estiver instalado (`npm ci`); sem ele avisa que pulou.
- **Prova:** `node .claude/hooks/testes/testar-pacote-ia.mjs`.
