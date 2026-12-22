'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { DsEmptyState } from '@/components/ds/feedback/ds-empty-state'
import { DsCard } from '@/components/ds/layout/ds-card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth/auth-context'
import { getClient } from '@/lib/supabase/client'
import { PROMOS_KEYS } from '@/lib/promos/chaves'
import { formatarDataHora, formatarPreco, lerPreco } from '@/lib/promos/formatar'
import type { AlertaUsuario } from '@/lib/promos/tipos'

async function listar(): Promise<AlertaUsuario[]> {
  const { data, error } = await getClient()
    .from('alertas_usuarios').select('*').eq('ativo', true).order('criado_em', { ascending: false })
  if (error) throw new Error('Não foi possível carregar seus alertas.')
  return (data ?? []) as AlertaUsuario[]
}

export function MeusAlertas() {
  const { user } = useAuth()
  const params = useSearchParams()
  const qc = useQueryClient()
  const [termo, setTermo] = useState(params.get('termo') ?? '')
  const precoSugerido = Number(params.get('preco'))
  const [preco, setPreco] = useState(Number.isFinite(precoSugerido) && precoSugerido > 0 ? String(precoSugerido).replace('.', ',') : '')
  const [erroForm, setErroForm] = useState('')

  const alertas = useQuery({ queryKey: PROMOS_KEYS.alertas(), queryFn: listar, enabled: !!user })

  const criar = useMutation({
    mutationFn: async (novo: { termo: string; preco_limite: number | null }) => {
      if (!user) throw new Error('Entre na sua conta para criar alertas.')
      const { data, error } = await getClient()
        .from('alertas_usuarios').insert({ user_id: user.id, termo: novo.termo, preco_limite: novo.preco_limite, ativo: true })
        .select('id').single()
      if (error) throw new Error('Não foi possível salvar o alerta.')
      return data.id as number
    },
    onSuccess: async (id) => {
      setTermo('')
      setPreco('')
      await qc.invalidateQueries({ queryKey: PROMOS_KEYS.alertas() })
      const r = await fetch('/api/alertas/email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ alertaId: id }) })
      if (r.ok) toast.success(`Alerta criado. Enviamos a confirmação para ${user?.email ?? 'seu e-mail'}.`)
      else toast.warning(((await r.json().catch(() => ({}))) as { erro?: string }).erro ?? 'Alerta criado, mas o e-mail de confirmação não saiu.')
    },
    onError: (e: Error) => setErroForm(e.message),
  })

  // remover = apagar (a RLS da tabela só permite DELETE do próprio alerta; UPDATE não tem regra e afetava 0 linhas
  // sem erro). O select confirma que a linha saiu; a lista volta atrás se o banco recusar
  const desativar = useMutation({
    mutationFn: async (id: number) => {
      const { data, error } = await getClient().from('alertas_usuarios').delete().eq('id', id).select('id')
      if (error || !data?.length) throw new Error('Não foi possível remover o alerta.')
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: PROMOS_KEYS.alertas() })
      const antes = qc.getQueryData<AlertaUsuario[]>(PROMOS_KEYS.alertas())
      qc.setQueryData<AlertaUsuario[]>(PROMOS_KEYS.alertas(), (l) => l?.filter((a) => a.id !== id))
      return { antes }
    },
    onError: (e: Error, _id, ctx) => {
      qc.setQueryData(PROMOS_KEYS.alertas(), ctx?.antes)
      toast.error(e.message)
    },
    onSuccess: () => toast.success('Alerta removido.'),
  })

  function enviar(e: FormEvent) {
    e.preventDefault()
    setErroForm('')
    const t = termo.trim()
    if (t.length < 2) return setErroForm('Escreva o produto ou termo do alerta (2 letras ou mais).')
    const limite = lerPreco(preco)
    if (Number.isNaN(limite)) return setErroForm('Preço limite inválido. Use, por exemplo, 1.299,90.')
    criar.mutate({ termo: t.slice(0, 120), preco_limite: limite })
  }

  return (
    <div className="space-y-6">
      <DsCard>
        <form onSubmit={enviar} className="space-y-3" noValidate>
          <h2 className="text-sm font-semibold">Novo alerta</h2>
          {erroForm && <DsAlert variant="danger">{erroForm}</DsAlert>}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="termo">Produto ou termo</Label>
              <Input id="termo" placeholder="Ex.: RTX 4070" value={termo} onChange={(e) => setTermo(e.target.value)} maxLength={120} />
            </div>
            <div className="space-y-1.5 sm:w-48">
              <Label htmlFor="preco">Avisar abaixo de (opcional)</Label>
              <Input id="preco" inputMode="decimal" placeholder="R$ 0,00" value={preco} onChange={(e) => setPreco(e.target.value)} />
            </div>
            <Button type="submit" disabled={criar.isPending}>{criar.isPending ? 'Salvando…' : 'Criar alerta'}</Button>
          </div>
          <p className="text-xs text-[var(--ds-text-3)]">Avisamos por e-mail ({user?.email}) quando aparecer oferta que combine com o termo.</p>
        </form>
      </DsCard>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Alertas ativos</h2>
        {alertas.isPending ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14" />)
        ) : alertas.isError ? (
          <DsAlert variant="danger">
            {alertas.error.message} <button type="button" className="underline" onClick={() => void alertas.refetch()}>Tentar de novo</button>
          </DsAlert>
        ) : alertas.data.length === 0 ? (
          <DsEmptyState icon={<Bell className="h-5 w-5" />} title="Você ainda não tem alertas" description="Crie o primeiro acima, ou pelo botão «Criar alerta de preço» na página de um produto." />
        ) : (
          alertas.data.map((a) => (
            <DsCard key={a.id} padding="sm" className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/produto/${encodeURIComponent(a.termo)}`} className="block truncate font-medium hover:text-[var(--ds-primary)]">{a.termo}</Link>
                <p className="text-xs text-[var(--ds-text-3)]">
                  {a.preco_limite ? `Abaixo de ${formatarPreco(a.preco_limite)}` : 'Qualquer preço'} · criado em {formatarDataHora(a.criado_em)}
                </p>
              </div>
              <Button variant="ghost" size="sm" aria-label={`Remover alerta ${a.termo}`} disabled={desativar.isPending} onClick={() => desativar.mutate(a.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </DsCard>
          ))
        )}
      </section>
    </div>
  )
}
