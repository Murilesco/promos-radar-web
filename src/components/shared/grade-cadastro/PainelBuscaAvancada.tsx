'use client'

import { useState } from 'react'
import { Plus, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { BUSCA_AVANCADA_VAZIA, MAX_CONDICOES, OPERADORES, type BuscaAvancada, type CondicaoAvancada, type GradeCampoAvancado } from './busca-avancada'

interface Props {
  campos: GradeCampoAvancado[]
  valor: BuscaAvancada
  aplicar: (b: BuscaAvancada) => void
}

const SELECT = 'h-9 rounded-md border border-input bg-background px-2 text-sm'

/** Painel «Busca avançada»: condições (campo + operador + valor) ligadas por E (todas) ou OU (qualquer uma). */
export function PainelBuscaAvancada({ campos, valor, aplicar }: Props) {
  const [aberto, setAberto] = useState(false)
  const [rascunho, setRascunho] = useState<BuscaAvancada>(valor)
  const ativas = valor.condicoes.length

  const novaCondicao = (): CondicaoAvancada => ({ campo: campos[0].id, op: OPERADORES[campos[0].tipo][0].op, valor: '' })
  const mudar = (i: number, p: Partial<CondicaoAvancada>) =>
    setRascunho((r) => ({ ...r, condicoes: r.condicoes.map((c, j) => (j === i ? { ...c, ...p } : c)) }))
  const mudarCampo = (i: number, id: string) => {
    const f = campos.find((x) => x.id === id) ?? campos[0]
    mudar(i, { campo: f.id, op: OPERADORES[f.tipo][0].op, valor: '' })
  }

  return (
    <Popover open={aberto} onOpenChange={(o) => { setAberto(o); if (o) setRascunho(valor.condicoes.length ? valor : { modo: 'e', condicoes: [novaCondicao()] }) }}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-label="Busca avançada">
          <SlidersHorizontal className="mr-1 h-4 w-4" /> Busca avançada{ativas > 0 && ` (${ativas})`}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(92vw,640px)] space-y-3">
        <div className="flex items-center gap-2 text-sm">
          <span>Mostrar registros que atendem</span>
          <select aria-label="Modo" className={SELECT} value={rascunho.modo} onChange={(e) => setRascunho({ ...rascunho, modo: e.target.value === 'ou' ? 'ou' : 'e' })}>
            <option value="e">todas as condições (E)</option>
            <option value="ou">qualquer condição (OU)</option>
          </select>
        </div>
        {rascunho.condicoes.map((c, i) => {
          const f = campos.find((x) => x.id === c.campo) ?? campos[0]
          return (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select aria-label={`Campo ${i + 1}`} className={SELECT} value={c.campo} onChange={(e) => mudarCampo(i, e.target.value)}>
                {campos.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
              <select aria-label={`Operador ${i + 1}`} className={SELECT} value={c.op} onChange={(e) => mudar(i, { op: e.target.value as CondicaoAvancada['op'] })}>
                {OPERADORES[f.tipo].map((o) => <option key={o.op} value={o.op}>{o.rotulo}</option>)}
              </select>
              {f.tipo === 'opcoes' ? (
                <select aria-label={`Valor ${i + 1}`} className={SELECT} value={c.valor} onChange={(e) => mudar(i, { valor: e.target.value })}>
                  <option value="">Escolha…</option>
                  {f.opcoes?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <Input aria-label={`Valor ${i + 1}`} className="h-9 w-40" type={f.tipo === 'data' ? 'date' : f.tipo === 'numero' ? 'number' : 'text'} value={c.valor} onChange={(e) => mudar(i, { valor: e.target.value })} />
              )}
              <Button variant="ghost" size="sm" aria-label={`Remover condição ${i + 1}`} onClick={() => setRascunho((r) => ({ ...r, condicoes: r.condicoes.filter((_, j) => j !== i) }))}><X className="h-4 w-4" /></Button>
            </div>
          )
        })}
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" disabled={rascunho.condicoes.length >= MAX_CONDICOES} onClick={() => setRascunho((r) => ({ ...r, condicoes: [...r.condicoes, novaCondicao()] }))}>
            <Plus className="mr-1 h-4 w-4" /> Condição
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => { aplicar(BUSCA_AVANCADA_VAZIA); setAberto(false) }}>Limpar</Button>
            <Button size="sm" onClick={() => { aplicar({ ...rascunho, condicoes: rascunho.condicoes.filter((c) => c.valor.trim()) }); setAberto(false) }}>Aplicar</Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
