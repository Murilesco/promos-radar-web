'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Checkbox } from '@/components/ui/checkbox'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { DsPageHeader } from '@/components/ds/layout/ds-page-header'
import { useAuth } from '@/lib/auth/auth-context'
import { ACOES, modulosOrfaos, type Acao, type LinhaPermissao } from '@/lib/auth/permissoes'
import { MODULOS_DO_CODIGO } from '@/lib/nav-config'
import { getClient } from '@/lib/supabase/client'

interface Modulo { codigo: string; rotulo: string }
interface Papel { codigo: string; rotulo: string }

/** Matriz papel × módulo × ação. Administrador não aparece: ele sempre pode tudo. */
export function GradePermissoes() {
  const { perfil, carregando } = useAuth()
  const admin = perfil?.papel === 'admin'
  const qc = useQueryClient()
  const [papelSel, setPapelSel] = useState<string>('')

  const dados = useQuery({
    queryKey: ['permissoes-matriz'],
    enabled: admin,
    queryFn: async () => {
      const sb = getClient()
      const [m, p, pe] = await Promise.all([
        sb.from('modulos').select('codigo,rotulo').order('ordem'),
        sb.from('papeis').select('codigo,rotulo').neq('codigo', 'admin').order('rotulo'),
        sb.from('permissoes').select('papel,modulo,acao'),
      ])
      const erro = m.error ?? p.error ?? pe.error
      if (erro) throw new Error(erro.message)
      return { modulos: (m.data ?? []) as Modulo[], papeis: (p.data ?? []) as Papel[], permissoes: (pe.data ?? []) as LinhaPermissao[] }
    },
  })

  const alternar = useMutation({
    mutationFn: async (v: { papel: string; modulo: string; acao: Acao; conceder: boolean }) => {
      const t = getClient().from('permissoes')
      const { error } = v.conceder
        ? await t.insert({ papel: v.papel, modulo: v.modulo, acao: v.acao })
        : await t.delete().eq('papel', v.papel).eq('modulo', v.modulo).eq('acao', v.acao)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['permissoes-matriz'] }),
    onError: () => toast.error('Não foi possível salvar a permissão.'),
  })

  if (carregando) return null
  if (!admin) return <DsAlert variant="warning">Esta tela é só para administradores.</DsAlert>
  if (dados.error) return <DsAlert variant="danger">Não foi possível carregar as permissões.</DsAlert>
  if (!dados.data) return null

  const { modulos, papeis, permissoes } = dados.data
  const papel = papelSel || papeis[0]?.codigo || ''
  const orfaos = modulosOrfaos(MODULOS_DO_CODIGO, modulos.map((m) => m.codigo))
  const tem = (modulo: string, acao: string) => permissoes.some((l) => l.papel === papel && l.modulo === modulo && l.acao === acao)

  return (
    <div>
      <DsPageHeader title="Permissões" subtitle="O administrador sempre pode tudo. Marque o que cada papel pode fazer." />
      {orfaos.length > 0 && (
        <DsAlert variant="warning" className="mb-3">
          Módulo(s) no menu sem cadastro no banco: {orfaos.join(', ')}. Ninguém além do administrador consegue acessá-los até criar a linha em <code>modulos</code> (migration).
        </DsAlert>
      )}
      <div className="mb-3 flex items-center gap-2">
        <label htmlFor="perm-papel" className="text-sm text-[var(--ds-text-2)]">Papel</label>
        <select id="perm-papel" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={papel} onChange={(e) => setPapelSel(e.target.value)}>
          {papeis.map((p) => <option key={p.codigo} value={p.codigo}>{p.rotulo}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface)]">
        <table className="w-full text-sm">
          <thead className="bg-[var(--ds-surface-2)] text-left text-[var(--ds-text-2)]">
            <tr><th className="px-3 py-2 font-medium">Módulo</th>{ACOES.map((a) => <th key={a.id} className="w-24 px-3 py-2 text-center font-medium">{a.rotulo}</th>)}</tr>
          </thead>
          <tbody>
            {modulos.map((m) => (
              <tr key={m.codigo} className="border-t border-[var(--ds-border)]">
                <td className="px-3 py-2">{m.rotulo}</td>
                {ACOES.map((a) => (
                  <td key={a.id} className="px-3 py-2 text-center">
                    <Checkbox aria-label={`${a.rotulo} ${m.rotulo}`} checked={tem(m.codigo, a.id)} disabled={alternar.isPending}
                      onCheckedChange={(on) => alternar.mutate({ papel, modulo: m.codigo, acao: a.id, conceder: on })} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
