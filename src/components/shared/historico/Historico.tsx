'use client'

/** Histórico de um registro (quem mudou o quê e quando), lido de audit_log. Só leitura. */
import { useQuery } from '@tanstack/react-query'
import { dataHoraBr } from '@/components/shared/grade-cadastro/formatar'
import { getClient } from '@/lib/supabase/client'

interface Entrada { id: number; em: string; usuario_id: string | null; acao: 'criou' | 'alterou' | 'apagou'; mudancas: Record<string, { de: unknown; para: unknown }> }

const mostrar = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v))
const ROTULO = { criou: 'Criou', alterou: 'Alterou', apagou: 'Apagou' } as const

/** Campos que não interessam a quem lê (ficam no banco, só não aparecem). */
const OCULTOS = new Set(['id', 'created_at', 'created_by', 'updated_at'])

export function Historico({ tabela, registroId }: { tabela: string; registroId: string }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['historico', tabela, registroId],
    queryFn: async () => {
      const sb = getClient()
      const { data, error } = await sb.from('audit_log').select('id,em,usuario_id,acao,mudancas').eq('tabela', tabela).eq('registro_id', registroId).order('em', { ascending: false }).limit(100)
      if (error) throw new Error(error.message)
      const ids = [...new Set((data ?? []).map((e) => e.usuario_id).filter(Boolean))] as string[]
      // nomes de quem mudou (a RLS de usuários só mostra o que a pessoa pode ver; o resto aparece como «outra pessoa»)
      const nomes = new Map<string, string>()
      if (ids.length) {
        const { data: us } = await sb.from('usuarios').select('id,nome,email').in('id', ids)
        for (const u of us ?? []) nomes.set(u.id as string, ((u.nome as string | null) || (u.email as string)))
      }
      return { entradas: (data ?? []) as Entrada[], nomes }
    },
  })
  if (isLoading) return <p className="text-sm text-[var(--ds-text-3)]">Carregando…</p>
  if (error) return <p role="alert" className="text-sm text-[var(--ds-danger-text)]">Não foi possível carregar o histórico.</p>
  if (!data?.entradas.length) return <p className="text-sm text-[var(--ds-text-3)]">Sem histórico.</p>
  return (
    <ol className="space-y-3 text-sm">
      {data.entradas.map((e) => {
        const campos = Object.entries(e.mudancas).filter(([k]) => !OCULTOS.has(k))
        return (
          <li key={e.id} className="border-l-2 border-[var(--ds-border)] pl-3">
            <p><strong>{ROTULO[e.acao]}</strong> · {e.usuario_id ? data.nomes.get(e.usuario_id) ?? 'outra pessoa' : 'sistema'} · <span className="font-mono text-xs">{dataHoraBr(e.em)}</span></p>
            {e.acao === 'alterou' && (
              <ul className="mt-1 space-y-0.5 text-[var(--ds-text-2)]">
                {campos.map(([k, v]) => <li key={k}>{k}: {mostrar(v.de)} → <strong>{mostrar(v.para)}</strong></li>)}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}
