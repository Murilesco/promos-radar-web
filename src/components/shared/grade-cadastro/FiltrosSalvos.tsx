'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bookmark, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { getClient } from '@/lib/supabase/client'

interface Salvo { id: string; nome: string; consulta: string }

interface Props {
  entidade: string
  /** Texto do estado atual (o mesmo do endereço, sem a página). */
  consultaAtual: string
  aplicar: (consulta: string) => void
}

/** «Filtros salvos»: guarda o estado da Grade (busca, filtros, ordem, busca avançada) com um nome, por pessoa. */
export function FiltrosSalvos({ entidade, consultaAtual, aplicar }: Props) {
  const qc = useQueryClient()
  const chave = ['filtros-salvos', entidade]
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const lista = useQuery({
    queryKey: chave,
    enabled: aberto,
    queryFn: async () => {
      const { data, error } = await getClient().from('filtros_salvos').select('id,nome,consulta').eq('entidade', entidade).order('nome')
      if (error) throw new Error(error.message)
      return (data ?? []) as Salvo[]
    },
  })
  const salvar = useMutation({
    mutationFn: async () => {
      const { error } = await getClient().from('filtros_salvos').insert({ entidade, nome: nome.trim(), consulta: consultaAtual })
      if (error) throw new Error(error.code === '23505' ? 'Já existe um filtro com esse nome.' : 'Não foi possível salvar.')
    },
    onSuccess: () => { setNome(''); toast.success('Filtro salvo.'); return qc.invalidateQueries({ queryKey: chave }) },
    onError: (e: Error) => toast.error(e.message),
  })
  const apagar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await getClient().from('filtros_salvos').delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
    onError: () => toast.error('Não foi possível apagar.'),
  })

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild><Button variant="outline" size="sm"><Bookmark className="mr-1 h-4 w-4" /> Filtros salvos</Button></PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3">
        <ul className="max-h-52 space-y-1 overflow-auto">
          {lista.data?.length === 0 && <li className="text-sm text-[var(--ds-text-3)]">Nenhum filtro salvo.</li>}
          {lista.data?.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2">
              <button className="flex-1 truncate rounded px-2 py-1 text-left text-sm hover:bg-[var(--ds-surface-2)]" onClick={() => { aplicar(f.consulta); setAberto(false) }}>{f.nome}</button>
              <Button variant="ghost" size="sm" aria-label={`Apagar filtro ${f.nome}`} onClick={() => apagar.mutate(f.id)}><Trash2 className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) salvar.mutate() }}>
          <Input aria-label="Nome do filtro" placeholder="Nome para o filtro atual" maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} />
          <Button type="submit" size="sm" disabled={!nome.trim() || salvar.isPending}>Salvar</Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}
