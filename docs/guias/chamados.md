# Chamados (botão em toda página)

Qualquer pessoa logada abre um chamado — **problema, sugestão ou dúvida** — de qualquer página do painel, pelo botão «Chamado» fixo no canto da tela. Quem atende responde na tela **Chamados**.

## Como funciona

- **Botão:** `src/components/shared/chamado/BotaoChamado.tsx`, colocado uma vez no layout do painel (`src/app/(painel)/layout.tsx`). Abre uma janela com o tipo e o texto; avisa o que vai junto sozinho.
- **O que vai junto, sozinho:** a página (caminho sem `token`, `code`, `senha`, `access_token` e parecidos, e sem a parte depois de `#`), o tamanho da tela, o navegador e a versão do sistema (variável `NEXT_PUBLIC_VERSAO`; sem ela, «dev»). Quem monta isso é a função pura `src/lib/chamados.ts`, com teste.
- **Tela:** `/chamados` (Grade de cadastros, `src/components/chamados/chamados-grade.tsx`). Todo logado vê **os seus** e a resposta. Quem tem «editar» no módulo `chamados` (o administrador sempre) vê **todos**, responde (status + resposta) e muda status em lote.
- **Banco:** `migrations/0010_chamados.sql`. A regra que vale é a do banco (RLS):
  - só abre em nome próprio, como «aberto» e sem resposta;
  - quem abriu não muda o próprio texto; só quem atende muda `status` e `resposta`;
  - ninguém apaga chamado (fica o histórico); abrir e responder entram no histórico (`fn_auditar`).
- **Menu:** o item «Chamados» não tem módulo (todo logado vê). O módulo `chamados` do banco serve só para quem atende (`MODULOS_SEM_ITEM_DE_MENU` em `src/lib/nav-config.ts`).

## Dar a um papel o direito de atender

Em Administração → Permissões, marque `chamados` → «ver» (enxerga a fila) e «editar» (responde).

## Versão no chamado

Defina `NEXT_PUBLIC_VERSAO` no build (por exemplo, o número da versão ou o código curto do commit). Ela é lida na hora do build; sem ela o chamado mostra «dev».

## Para adaptar

- Mudar os tipos: `TIPOS_CHAMADO` em `src/lib/chamados.ts` **e** o `CHECK` da coluna `tipo` (migration nova, nunca editar a 0010).
- Tirar o botão de uma área: ele só existe no layout do painel; páginas fora dele (login, públicas) não têm.
- Não há envio por e-mail nem notificação: é só registro e resposta dentro do sistema.
