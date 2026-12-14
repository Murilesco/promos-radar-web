# Histórico e anexos

## Histórico (auditoria)
Tabela `audit_log` (migration 0008): quem, quando, tabela, registro, ação (criou/alterou/apagou) e **só os campos que mudaram**
(`de → para`). Só acrescenta: o app não edita nem apaga linhas. Quem lê: quem tem «ver» no módulo da tabela.
Ligar numa tabela nova:

```sql
CREATE TRIGGER x_auditar AFTER INSERT OR UPDATE OR DELETE ON public.x
  FOR EACH ROW EXECUTE FUNCTION public.fn_auditar('<modulo>');
```
Na Grade: um subitem `ver: (l) => <Historico tabela="x" registroId={l.id} />` (exemplo em `itens-grade.tsx`).
Já auditados: itens, usuários (papel/situação/nome), permissões, anexos. Campos chamados senha/token/secret nunca são gravados.

## Anexos
Decisão em `docs/decisoes/005-anexos-em-disco.md`. Metadados em `public.anexos`, bytes em `ANEXOS_DIR`.
- Aceita PDF, PNG, JPG, WebP, TXT e CSV até 10 MB; confere a assinatura dos bytes; guarda com nome = uuid.
- Baixar: `/api/anexos/<id>` (sem permissão «ver» → 404). Enviar/apagar: exige «editar» no módulo (RLS).
- Entidade nova aceita anexos com uma linha em `anexos_catalogo (tabela, modulo)` e, na Grade, um subitem com
  `<VerAnexos/>` e `<EnviarAnexo/>`.
- **Backup:** inclua `ANEXOS_DIR` junto com o banco.
