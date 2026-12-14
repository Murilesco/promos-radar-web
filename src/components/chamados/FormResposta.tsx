'use client'

import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { GRADE_KEYS } from '@/hooks/use-grade-cadastro'
import { getClient } from '@/lib/supabase/client'
import { STATUS_CHAMADO, TIPOS_CHAMADO, type StatusChamado } from '@/lib/chamados'
import type { Chamado } from './chamados-grade'

/** Responder um chamado: muda status e resposta (o texto de quem abriu não muda; o banco garante). */
export function FormResposta({ chamado, onFechar }: { chamado: Chamado; onFechar: () => void }) {
  const qc = useQueryClient()
  const [status, setStatus] = useState<StatusChamado>(chamado.status)
  const [resposta, setResposta] = useState(chamado.resposta ?? '')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (resposta.length > 4000) return setErro('A resposta passou de 4000 letras. Resuma um pouco.')
    setSalvando(true)
    const { error } = await getClient().from('chamados').update({ status, resposta: resposta.trim() || null }).eq('id', chamado.id)
    setSalvando(false)
    if (error) return setErro('Não foi possível salvar. Tente de novo.')
    toast.success('Chamado atualizado.')
    await qc.invalidateQueries({ queryKey: GRADE_KEYS.entidade('chamados') })
    onFechar()
  }

  return (
    <form onSubmit={salvar} className="space-y-3" noValidate>
      {erro && <p role="alert" className="text-sm text-[var(--ds-danger-text)]">{erro}</p>}
      <div className="rounded-md border border-[var(--ds-border)] bg-[var(--ds-surface-2)] p-3 text-sm">
        <p className="mb-1 text-xs text-[var(--ds-text-3)]">{TIPOS_CHAMADO[chamado.tipo]} · <span className="font-mono">{chamado.pagina}</span></p>
        <p className="whitespace-pre-wrap break-words">{chamado.descricao}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ch-status">Status</Label>
        <select id="ch-status" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value as StatusChamado)}>
          {Object.entries(STATUS_CHAMADO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ch-resposta">Resposta</Label>
        <Textarea id="ch-resposta" value={resposta} rows={4} maxLength={4000} onChange={(e) => setResposta(e.target.value)} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>Cancelar</Button>
        <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
      </div>
    </form>
  )
}
