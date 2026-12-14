'use client'

import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { executarLote, planejarItemLote, resumoLote, validarValorLote, type AlteracaoLote, type ResultadoItem } from './lote'
import type { GradeAcoes, GradeLinha } from './tipos'

const ROTULO_ESTADO: Record<ResultadoItem['estado'], string> = { pendente: 'Aguardando…', ok: 'Feito', erro: 'Erro', pulado: 'Pulado' }

function Progresso({ itens }: { itens: ResultadoItem[] }) {
  return (
    <ul className="max-h-60 space-y-1 overflow-auto text-sm" aria-live="polite">
      {itens.map((i) => (
        <li key={i.id} className="flex justify-between gap-3">
          <span className="truncate">{i.nome}</span>
          <span className={i.estado === 'erro' ? 'text-[var(--ds-danger-text)]' : i.estado === 'ok' ? 'text-[var(--ds-success-text)]' : 'text-[var(--ds-text-3)]'}>
            {ROTULO_ESTADO[i.estado]}{i.mensagem ? ` — ${i.mensagem}` : ''}
          </span>
        </li>
      ))}
    </ul>
  )
}

type Excluir<R> = Extract<GradeAcoes<R>['excluir'], { tipo: 'disponivel' }>

/** Confirmação de exclusão (um ou vários itens). Roda em sequência e mostra o resultado item a item. */
export function DialogoExcluir<R extends GradeLinha>({ linhas, acao, singular, idDe, nomeDe, aberto, fechar, aoConcluir }: {
  linhas: R[]; acao: Excluir<R>; singular: string; idDe: (l: R) => string; nomeDe: (l: R) => string
  aberto: boolean; fechar: () => void; aoConcluir: (resumo: { ok: number; erro: number; pulado: number }) => void
}) {
  const t = acao.textos
  const [motivo, setMotivo] = useState('')
  const [digitado, setDigitado] = useState('')
  const [itens, setItens] = useState<ResultadoItem[] | null>(null)
  const [rodando, setRodando] = useState(false)
  const verbo = t?.verbo ?? 'Excluir'
  const liberado = !t?.confirmacaoDigitada || digitado.trim() === t.confirmacaoDigitada
  const titulo = linhas.length === 1 ? `${verbo} este ${singular}?` : `${verbo} ${linhas.length} itens?`

  async function confirmar() {
    setRodando(true)
    const res = await executarLote({
      linhas, idDe, nomeDe, checar: acao.pode,
      executar: (l) => acao.excluirUm(l, { motivo: motivo.trim() || undefined }),
      onProgresso: setItens,
    })
    setRodando(false)
    aoConcluir(resumoLote(res))
  }
  function sair() {
    if (rodando) return
    setItens(null); setMotivo(''); setDigitado('')
    fechar()
  }

  return (
    <Dialog open={aberto} onOpenChange={(o) => { if (!o) sair() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{t?.descricao ?? 'Esta ação não pode ser desfeita.'}</DialogDescription>
        </DialogHeader>
        {itens ? <Progresso itens={itens} /> : (
          <div className="space-y-3">
            <ul className="max-h-32 list-disc overflow-auto pl-5 text-sm">{linhas.slice(0, 10).map((l) => <li key={idDe(l)}>{nomeDe(l)}</li>)}{linhas.length > 10 && <li>… e mais {linhas.length - 10}</li>}</ul>
            {t?.pedirMotivo && (
              <div className="space-y-1.5"><Label htmlFor="motivo">Motivo (opcional)</Label><Input id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} /></div>
            )}
            {t?.confirmacaoDigitada && (
              <div className="space-y-1.5"><Label htmlFor="conf">Digite {t.confirmacaoDigitada} para confirmar</Label><Input id="conf" value={digitado} onChange={(e) => setDigitado(e.target.value)} autoComplete="off" /></div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={sair} disabled={rodando}>{itens ? 'Fechar' : 'Cancelar'}</Button>
          {!itens && <Button variant="destructive" onClick={confirmar} disabled={!liberado || rodando}>{verbo}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type Lote<R> = NonNullable<GradeAcoes<R>['lote']>

/** Editar em lote: cada campo começa em «Não alterar»; só os preenchidos mudam. */
export function DialogoLote<R extends GradeLinha>({ linhas, acao, idDe, nomeDe, aberto, fechar, aoConcluir }: {
  linhas: R[]; acao: Lote<R>; idDe: (l: R) => string; nomeDe: (l: R) => string
  aberto: boolean; fechar: () => void; aoConcluir: (resumo: { ok: number; erro: number; pulado: number }) => void
}) {
  const [valores, setValores] = useState<Record<string, string>>({})
  const [itens, setItens] = useState<ResultadoItem[] | null>(null)
  const [rodando, setRodando] = useState(false)

  const alteracoes: AlteracaoLote[] = useMemo(
    () => acao.campos.filter((c) => (valores[c.id] ?? '') !== '').map((c) => ({ campo: c.id, label: c.label, valor: valores[c.id] })),
    [acao.campos, valores],
  )
  const erros = acao.campos.map((c) => (valores[c.id] ? validarValorLote(c, valores[c.id]) : true)).filter((r) => r !== true)

  async function aplicar() {
    setRodando(true)
    const res = await executarLote({
      linhas, idDe, nomeDe,
      checar: (l) => (planejarItemLote(l, alteracoes, (li, campo, valor) => acao.campos.find((c) => c.id === campo)?.aceita?.(li, valor) ?? true).aplicar.length ? true : 'nada a alterar neste item'),
      executar: async (l) => {
        const plano = planejarItemLote(l, alteracoes, (li, campo, valor) => acao.campos.find((c) => c.id === campo)?.aceita?.(li, valor) ?? true)
        for (const a of plano.aplicar) await acao.aplicar(l, a.campo, a.valor)
      },
      onProgresso: setItens,
    })
    setRodando(false)
    aoConcluir(resumoLote(res))
  }
  function sair() { if (rodando) return; setItens(null); setValores({}); fechar() }

  return (
    <Dialog open={aberto} onOpenChange={(o) => { if (!o) sair() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar {linhas.length} {linhas.length === 1 ? 'item' : 'itens'} em lote</DialogTitle>
          <DialogDescription>Só os campos que você preencher serão alterados.</DialogDescription>
        </DialogHeader>
        {itens ? <Progresso itens={itens} /> : (
          <div className="space-y-3">
            {acao.campos.map((c) => (
              <div key={c.id} className="space-y-1.5">
                <Label htmlFor={`lote-${c.id}`}>{c.label}</Label>
                {c.tipo === 'numero'
                  ? <Input id={`lote-${c.id}`} inputMode="numeric" placeholder="Não alterar" value={valores[c.id] ?? ''} onChange={(e) => setValores({ ...valores, [c.id]: e.target.value })} />
                  : (
                    <select id={`lote-${c.id}`} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={valores[c.id] ?? ''} onChange={(e) => setValores({ ...valores, [c.id]: e.target.value })}>
                      <option value="">Não alterar</option>
                      {c.opcoes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  )}
              </div>
            ))}
            {erros.length > 0 && <p className="text-sm text-[var(--ds-danger-text)]">{String(erros[0])}</p>}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={sair} disabled={rodando}>{itens ? 'Fechar' : 'Cancelar'}</Button>
          {!itens && <Button onClick={aplicar} disabled={rodando || alteracoes.length === 0 || erros.length > 0}>Aplicar</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
