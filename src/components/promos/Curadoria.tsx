'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, Pencil, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { DsEmptyState } from '@/components/ds/feedback/ds-empty-state'
import { DsCard } from '@/components/ds/layout/ds-card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { FormProduto } from './FormProduto'
import { PROMOS_KEYS } from '@/lib/promos/chaves'
import { formatarDataHora, formatarPreco, linkSeguro } from '@/lib/promos/formatar'
import type { GrupoAnuncios, ProdutoCatalogo } from '@/lib/promos/tipos'

/** api_local.py do pipeline: só responde quando o navegador está no mesmo PC que ele. */
const API_LOCAL = process.env.NEXT_PUBLIC_PROMOS_RADAR_API_LOCAL_URL || 'http://localhost:5001'

const PRODUTO_VAZIO: ProdutoCatalogo = { id: null, nome_canonico: '', categoria: '', subcategoria: '', marca: '', linha: '', variante: '' }

async function pedir<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init ? { ...init, headers: { 'Content-Type': 'application/json', ...init.headers } } : undefined)
  const dados = (await r.json().catch(() => ({}))) as T & { erro?: string }
  if (!r.ok) throw new Error(dados.erro ?? `Falhou (${r.status}).`)
  return dados
}

const postar = <T,>(url: string, corpo: unknown) => pedir<T>(url, { method: 'POST', body: JSON.stringify(corpo) })
const chaveGrupo = (g: GrupoAnuncios) => (g.produto ? String(g.produto.id) : 'sem-produto')

function DialogoVincular({ salvando, onEscolher, onFechar }: { salvando: boolean; onEscolher: (id: number, nome: string) => void; onFechar: () => void }) {
  const [texto, setTexto] = useState('')
  const [termo, setTermo] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setTermo(texto.trim()), 300)
    return () => clearTimeout(t)
  }, [texto])
  const busca = useQuery({
    queryKey: PROMOS_KEYS.catalogoBusca(termo),
    enabled: termo.length >= 3,
    queryFn: () => pedir<{ produtos: ProdutoCatalogo[] }>(`/api/curadoria/catalogo?q=${encodeURIComponent(termo)}`).then((d) => d.produtos),
  })
  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto && !salvando) onFechar() }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Vincular a produto existente</DialogTitle></DialogHeader>
        <Input aria-label="Buscar produto no catálogo" placeholder="Buscar produto no catálogo (3 letras ou mais)" autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} />
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {termo.length < 3 ? null : busca.isPending ? (
            <Skeleton className="h-10" />
          ) : busca.isError ? (
            <DsAlert variant="danger">{busca.error.message}</DsAlert>
          ) : busca.data.length === 0 ? (
            <p className="text-sm text-[var(--ds-text-3)]">Nenhum produto encontrado.</p>
          ) : (
            busca.data.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={salvando}
                onClick={() => p.id && onEscolher(p.id, p.nome_canonico)}
                className="w-full rounded-lg border border-[var(--ds-border)] p-3 text-left text-sm hover:border-[var(--ds-primary)]"
              >
                <span className="font-medium">{p.nome_canonico}</span>
                <span className="text-[var(--ds-text-3)]"> · {p.categoria || '—'} · {p.marca || '—'}</span>
              </button>
            ))
          )}
        </div>
        <DialogFooter><Button variant="outline" onClick={onFechar} disabled={salvando}>Cancelar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function Curadoria() {
  const qc = useQueryClient()
  const [texto, setTexto] = useState('')
  const [termo, setTermo] = useState('')
  const [aberto, setAberto] = useState<Record<string, boolean>>({})
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set())
  const [dialogo, setDialogo] = useState<null | { tipo: 'vincular' } | { tipo: 'novo' | 'editar'; produto: ProdutoCatalogo }>(null)

  const grupos = useQuery({
    queryKey: PROMOS_KEYS.curadoria(termo),
    enabled: termo.length > 0,
    queryFn: () => pedir<{ grupos: GrupoAnuncios[] }>(`/api/curadoria/anuncios?q=${encodeURIComponent(termo)}`).then((d) => d.grupos),
  })

  const recarregar = async () => {
    setSelecionados(new Set())
    await qc.invalidateQueries({ queryKey: PROMOS_KEYS.curadoria(termo) })
  }

  const vincular = useMutation({
    mutationFn: (args: { produtoId: number | null; nome?: string }) => postar('/api/curadoria/vincular', { ids: [...selecionados], produtoId: args.produtoId }),
    onSuccess: async (_d, args) => {
      toast.success(args.produtoId === null ? `${selecionados.size} anúncio(s) desvinculado(s).` : `${selecionados.size} anúncio(s) vinculado(s) a «${args.nome}».`)
      setDialogo(null)
      await recarregar()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const salvarProduto = useMutation({
    mutationFn: async (args: { produto: ProdutoCatalogo; vincularSelecionados: boolean }) => {
      const { id } = await postar<{ id: number }>('/api/curadoria/catalogo', args.produto)
      if (args.vincularSelecionados) await postar('/api/curadoria/vincular', { ids: [...selecionados], produtoId: id })
    },
    onSuccess: async (_d, args) => {
      toast.success(args.vincularSelecionados ? `Produto «${args.produto.nome_canonico}» salvo e ${selecionados.size} anúncio(s) vinculado(s).` : `Produto «${args.produto.nome_canonico}» atualizado.`)
      setDialogo(null)
      await recarregar()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const editar = useMutation({
    mutationFn: (id: number) => pedir<{ produto: Record<keyof ProdutoCatalogo, string | number | null> }>(`/api/curadoria/catalogo?id=${id}`),
    onSuccess: ({ produto: p }) => {
      const t = (v: string | number | null) => (v === null ? '' : String(v))
      setDialogo({ tipo: 'editar', produto: { id: Number(p.id), nome_canonico: t(p.nome_canonico), categoria: t(p.categoria), subcategoria: t(p.subcategoria), marca: t(p.marca), linha: t(p.linha), variante: t(p.variante) } })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  // matching + deduplicação só deste termo, no api_local.py do PC do pipeline (pode passar de 1 minuto)
  const organizar = useMutation({
    mutationFn: async () => {
      const r1 = await fetch(`${API_LOCAL}/rodar-agentes?q=${encodeURIComponent(termo)}`).catch(() => null)
      if (!r1) throw new Error('O servidor local (api_local.py) não respondeu. Ele só funciona no PC do pipeline.')
      const d1 = (await r1.json()) as { ok?: boolean; erro?: string; vinculados?: number }
      if (!r1.ok || d1.ok === false) throw new Error(d1.erro ?? 'Falha ao rodar os agentes de matching.')
      const r2 = await fetch(`${API_LOCAL}/deduplicar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ termo }) })
      const d2 = (await r2.json()) as { ok?: boolean; erro?: string; grupos?: number }
      if (!r2.ok || d2.ok === false) throw new Error(d2.erro ?? 'Falha ao deduplicar o catálogo.')
      return `${d1.vinculados ?? 0} anúncio(s) vinculado(s), ${d2.grupos ?? 0} duplicata(s) resolvida(s).`
    },
    onMutate: () => toast.info(`Organizando «${termo}»… pode levar mais de 1 minuto.`),
    onSuccess: async (resumo) => { toast.success(resumo); await recarregar() },
    onError: (e: Error) => toast.error(e.message),
  })

  const atualizarVista = useMutation({
    mutationFn: () => postar('/api/curadoria/atualizar-vista', {}),
    onSuccess: () => toast.success('Catálogo da página inicial atualizado.'),
    onError: (e: Error) => toast.error(e.message),
  })

  function buscar(e: FormEvent) {
    e.preventDefault()
    const t = texto.trim()
    if (!t) return
    setTermo(t)
    setSelecionados(new Set())
    setAberto({ 'sem-produto': true })
  }

  const alternar = (ids: number[], marcar: boolean) =>
    setSelecionados((atual) => {
      const novo = new Set(atual)
      for (const id of ids) {
        if (marcar) novo.add(id)
        else novo.delete(id)
      }
      return novo
    })

  const ocupado = vincular.isPending || salvarProduto.isPending

  return (
    <div className="space-y-4 pb-24">
      <form onSubmit={buscar} className="flex flex-col gap-2 sm:flex-row">
        <Input aria-label="Buscar anúncios" placeholder="Buscar anúncios (ex.: Cafeteira EOS 2 em 1)" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <Button type="submit" disabled={!texto.trim() || grupos.isFetching}>{grupos.isFetching ? 'Buscando…' : 'Buscar'}</Button>
        <Button type="button" variant="outline" disabled={!termo || organizar.isPending} onClick={() => organizar.mutate()} title="Roda os agentes de matching e deduplicação só para este termo">
          <Zap className="mr-1 h-4 w-4" /> {organizar.isPending ? 'Organizando…' : 'Organizar agora'}
        </Button>
        <Button type="button" variant="outline" disabled={atualizarVista.isPending} onClick={() => atualizarVista.mutate()} title="Refaz o resumo da página inicial com os vínculos novos">
          {atualizarVista.isPending ? 'Atualizando…' : 'Atualizar catálogo'}
        </Button>
      </form>
      <p className="text-xs text-[var(--ds-text-3)]">Dica: aspas para frase exata (&quot;Air Fryer EOS&quot;), - para excluir uma palavra.</p>

      {!termo ? (
        <DsEmptyState title="Busque um termo para começar" description="Os anúncios aparecem agrupados pelo produto do catálogo a que estão ligados." />
      ) : grupos.isPending ? (
        Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14" />)
      ) : grupos.isError ? (
        <DsAlert variant="danger">{grupos.error.message} <button type="button" className="underline" onClick={() => void grupos.refetch()}>Tentar de novo</button></DsAlert>
      ) : grupos.data.every((g) => g.anuncios.length === 0) ? (
        <DsEmptyState title={`Nenhum anúncio encontrado para «${termo}»`} description="Tente menos palavras ou só o modelo." />
      ) : (
        <div className="space-y-3">
          {grupos.data.filter((g) => g.anuncios.length > 0).map((g) => {
            const chave = chaveGrupo(g)
            const expandido = aberto[chave] ?? false
            const ids = g.anuncios.map((a) => a.id)
            const todos = ids.every((id) => selecionados.has(id))
            return (
              <DsCard key={chave} padding="none" className="overflow-hidden">
                <div className="flex items-center gap-2 p-3">
                  <button type="button" aria-expanded={expandido} onClick={() => setAberto((a) => ({ ...a, [chave]: !expandido }))} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    {expandido ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                    <span className="truncate text-sm font-semibold">
                      {g.produto ? g.produto.nome_canonico : 'Sem produto vinculado'}
                      <span className="font-normal text-[var(--ds-text-3)]">
                        {g.produto?.categoria ? ` · ${g.produto.categoria}` : ''}{g.produto?.marca ? ` · ${g.produto.marca}` : ''} ({g.anuncios.length})
                      </span>
                    </span>
                  </button>
                  {g.produto && (
                    <Button variant="ghost" size="sm" aria-label={`Editar produto ${g.produto.nome_canonico}`} disabled={editar.isPending} onClick={() => editar.mutate(g.produto!.id)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                {expandido && (
                  <div className="border-t border-[var(--ds-border)]">
                    <label className="flex items-center gap-2 px-3 py-2 text-xs text-[var(--ds-text-2)]">
                      <Checkbox checked={todos} onCheckedChange={(v) => alternar(ids, v)} aria-label="Selecionar todos deste grupo" />
                      Selecionar todos deste grupo
                    </label>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-[var(--ds-border)] text-left text-xs text-[var(--ds-text-3)]">
                            <th className="w-10 p-2"><span className="sr-only">Selecionar</span></th>
                            <th className="p-2">Visto em</th>
                            <th className="p-2">Anúncio</th>
                            <th className="p-2">Preço</th>
                            <th className="p-2">Loja</th>
                            <th className="p-2">Link</th>
                          </tr>
                        </thead>
                        <tbody>
                          {g.anuncios.map((a) => {
                            const link = linkSeguro(a.link)
                            return (
                              <tr key={a.id} className="border-b border-[var(--ds-border)] last:border-0">
                                <td className="p-2"><Checkbox checked={selecionados.has(a.id)} onCheckedChange={(v) => alternar([a.id], v)} aria-label={`Selecionar anúncio ${a.produto ?? a.id}`} /></td>
                                <td className="whitespace-nowrap p-2 text-xs">{formatarDataHora(a.data_criacao)}</td>
                                <td className="max-w-xs truncate p-2" title={a.produto ?? ''}>{a.produto}</td>
                                <td className="whitespace-nowrap p-2">{formatarPreco(a.preco)}</td>
                                <td className="whitespace-nowrap p-2">{a.loja_nome ?? '—'}</td>
                                <td className="p-2">{link && <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="text-[var(--ds-primary)] underline">Ver</a>}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </DsCard>
            )
          })}
        </div>
      )}

      {selecionados.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--ds-border)] bg-[var(--ds-surface)] p-3 shadow-[var(--ds-shadow-card-hover)]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
            <span className="mr-2 text-sm">{selecionados.size} selecionado(s)</span>
            <Button variant="outline" size="sm" disabled={ocupado} onClick={() => vincular.mutate({ produtoId: null })}>Desvincular</Button>
            <Button variant="outline" size="sm" disabled={ocupado} onClick={() => setDialogo({ tipo: 'vincular' })}>Vincular a produto existente</Button>
            <Button size="sm" disabled={ocupado} onClick={() => setDialogo({ tipo: 'novo', produto: { ...PRODUTO_VAZIO, nome_canonico: termo } })}>Criar produto e vincular</Button>
            <Link href={`/alertas?termo=${encodeURIComponent(termo)}`} className="text-sm text-[var(--ds-primary)] underline">Criar alerta deste termo</Link>
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setSelecionados(new Set())}>Limpar seleção</Button>
          </div>
        </div>
      )}

      {dialogo?.tipo === 'vincular' && (
        <DialogoVincular salvando={vincular.isPending} onFechar={() => setDialogo(null)} onEscolher={(id, nome) => vincular.mutate({ produtoId: id, nome })} />
      )}
      {(dialogo?.tipo === 'novo' || dialogo?.tipo === 'editar') && (
        <FormProduto
          titulo={dialogo.tipo === 'novo' ? `Criar produto e vincular ${selecionados.size} anúncio(s)` : 'Editar produto'}
          inicial={dialogo.produto}
          salvando={salvarProduto.isPending}
          onFechar={() => setDialogo(null)}
          onSalvar={(produto) => salvarProduto.mutate({ produto, vincularSelecionados: dialogo.tipo === 'novo' })}
        />
      )}
    </div>
  )
}
