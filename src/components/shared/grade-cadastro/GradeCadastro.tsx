'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, Download, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { DsEmptyState } from '@/components/ds/feedback/ds-empty-state'
import { DsPageHeader } from '@/components/ds/layout/ds-page-header'
import { LIMITE_EXPORTAR, useGradeCadastro } from '@/hooks/use-grade-cadastro'
import { cn } from '@/lib/utils'
import { appConfig } from '../../../../app.config'
import { baixarCsv, chaveParametros, montarCsv, TAMANHOS_PAGINA, textoRegistros, totalPaginas, type ParametrosGrade } from './consulta'
import { DialogoExcluir, DialogoLote } from './GradeDialogos'
import { DialogoLinha } from './DialogoLinha'
import { FiltrosSalvos } from './FiltrosSalvos'
import { PainelBuscaAvancada } from './PainelBuscaAvancada'
import { BUSCA_AVANCADA_VAZIA } from './busca-avancada'
import { deslocarColuna, moverColuna, ordemValida } from './colunas-ordem'
import { estadoDaUrl, estadoParaUrl } from './filtro-url'
import type { GradeAcoes, GradeConfig, GradeLinha, GradePode } from './tipos'

interface Props<R extends GradeLinha> {
  config: GradeConfig<R>
  acoes: GradeAcoes<R>
  /** Texto abaixo do título. */
  subtitulo?: string
  /** Faixa opcional entre o título e a barra de busca (avisos da entidade). */
  aviso?: ReactNode
}

const VAZIO: Set<string> = new Set()
const EVENTO_COLUNAS = 'grade-colunas'
const assinarColunas = (aoMudar: () => void) => {
  window.addEventListener(EVENTO_COLUNAS, aoMudar)
  window.addEventListener('storage', aoMudar)
  return () => { window.removeEventListener(EVENTO_COLUNAS, aoMudar); window.removeEventListener('storage', aoMudar) }
}
const lerColunas = (entidade: string) => { try { return localStorage.getItem(chaveColunas(entidade)) } catch { return null } }
const chaveColunas = (entidade: string) => `${appConfig.slug}-grade-${entidade}-colunas`

/** Grade de cadastros: lista com busca, filtros, ordenação, paginação, colunas, CSV e ações em lote. */
export function GradeCadastro<R extends GradeLinha>(props: Props<R>) {
  // useSearchParams exige Suspense no build; a grade lê o endereço uma vez, ao abrir.
  return (
    <Suspense>
      <GradeInterna {...props} />
    </Suspense>
  )
}

function GradeInterna<R extends GradeLinha>({ config, acoes, subtitulo, aviso }: Props<R>) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()

  const [params, setParams] = useState<ParametrosGrade>(() => estadoDaUrl(sp.toString(), config))
  const [textoBusca, setTextoBusca] = useState(params.busca)
  const timerBusca = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timerBusca.current) clearTimeout(timerBusca.current) }, [])
  // busca: digita livre e só consulta 350 ms depois da última tecla (volta para a página 1)
  const digitarBusca = (v: string) => {
    setTextoBusca(v)
    if (timerBusca.current) clearTimeout(timerBusca.current)
    timerBusca.current = setTimeout(() => setParams((p) => (p.busca === v ? p : { ...p, busca: v, pagina: 1 })), 350)
  }
  // A seleção vale só para a página/busca/filtro em que foi feita: guardamos junto a chave dos parâmetros.
  const chaveAtual = chaveParametros(params)
  const [sel, setSel] = useState<{ chave: string; ids: Set<string> }>({ chave: '', ids: new Set() })
  const selecionadas = sel.chave === chaveAtual ? sel.ids : VAZIO
  const setSelecionadas = (fn: Set<string> | ((s: Set<string>) => Set<string>)) =>
    setSel({ chave: chaveAtual, ids: typeof fn === 'function' ? fn(selecionadas) : fn })
  const [dialogo, setDialogo] = useState<{ tipo: 'novo' } | { tipo: 'editar'; linha: R } | { tipo: 'excluir'; linhas: R[] } | { tipo: 'lote' } | { tipo: 'detalhes'; linha: R } | { tipo: 'subitem'; linha: R; id: string } | null>(null)
  const [arrastando, setArrastando] = useState<string | null>(null)

  // colunas escolhidas ficam no navegador (por app e por entidade); useSyncExternalStore evita diferença entre servidor e navegador
  const salvoBruto = useSyncExternalStore(assinarColunas, () => lerColunas(config.entidade), () => null)
  const visiveis = useMemo(() => {
    try {
      const salvo = salvoBruto ? (JSON.parse(salvoBruto) as unknown) : null
      const validas = ordemValida(salvo, config.colunas.map((c) => c.id))
      if (validas.length) return validas
    } catch { /* valor corrompido: usa o padrão */ }
    return config.colunas.filter((c) => c.defaultVisible).map((c) => c.id)
  }, [salvoBruto, config.colunas])
  const salvarColunas = (ids: string[]) => {
    try { localStorage.setItem(chaveColunas(config.entidade), JSON.stringify(ids)); window.dispatchEvent(new Event(EVENTO_COLUNAS)) } catch { /* sem armazenamento: não lembra */ }
  }

  // estado → endereço (replace: não enche o histórico)
  useEffect(() => {
    const qs = estadoParaUrl(params, config)
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [params, config, router, pathname])

  const { data, isLoading, isFetching, error, buscarTodas, invalidar, refetch } = useGradeCadastro(config, params)
  const linhas = useMemo(() => data?.linhas ?? [], [data])
  const total = data?.total ?? 0
  const npag = totalPaginas(total, params.tamanho)
  // na ordem escolhida pela pessoa (arrastar)
  const colunas = visiveis.map((id) => config.colunas.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c)

  const mudar = useCallback((parcial: Partial<ParametrosGrade>) => setParams((p) => ({ ...p, pagina: 1, ...parcial })), [])
  const ordenar = (col: string) =>
    mudar({ ordem: { col, dir: params.ordem.col === col && params.ordem.dir === 'asc' ? 'desc' : 'asc' }, pagina: params.pagina })
  const temFiltro = !!params.busca || Object.values(params.filtros).some(Boolean) || !!params.avancada?.condicoes.length
  const aplicarSalvo = (consulta: string) => {
    const e = estadoDaUrl(consulta, config)
    if (timerBusca.current) clearTimeout(timerBusca.current)
    setTextoBusca(e.busca)
    setParams(e)
  }
  const limpar = () => { setTextoBusca(''); if (timerBusca.current) clearTimeout(timerBusca.current); setParams({ ...params, busca: '', filtros: {}, avancada: BUSCA_AVANCADA_VAZIA, pagina: 1 }) }

  const marcadas = linhas.filter((l) => selecionadas.has(config.idDe(l)))
  const todasMarcadas = linhas.length > 0 && marcadas.length === linhas.length
  const alternar = (id: string) => setSelecionadas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  async function exportar() {
    try {
      const todas = await buscarTodas()
      const cols = colunas
      baixarCsv(`${config.entidade}.csv`, montarCsv(cols.map((c) => c.label), todas.map((l) => cols.map((c) => c.texto(l)))))
      if (todas.length >= LIMITE_EXPORTAR) toast.warning(`Exportadas as primeiras ${LIMITE_EXPORTAR} linhas. Use filtros para exportar o resto.`)
    } catch (e) {
      toast.error(`Não foi possível exportar: ${e instanceof Error ? e.message : 'erro'}`)
    }
  }
  const aoConcluir = (r: { ok: number; erro: number; pulado: number }, feito = 'concluído(s)') => {
    invalidar()
    setSelecionadas(new Set())
    acoes.aposMudancaEmLote?.()
    if (r.erro) toast.error(`${r.ok} ${feito}, ${r.erro} com erro${r.pulado ? `, ${r.pulado} pulado(s)` : ''}.`)
    else toast.success(`${r.ok} ${feito}${r.pulado ? `, ${r.pulado} pulado(s)` : ''}.`)
  }

  const podeNovo = acoes.novo.tipo === 'dialogo'
  const excluir = acoes.excluir.tipo === 'disponivel' ? acoes.excluir : null
  const motivo = (p: GradePode | undefined) => (p === true || p === undefined ? undefined : p)

  return (
    <div>
      <DsPageHeader
        title={config.titulo}
        subtitle={subtitulo}
        actions={
          <Button onClick={() => setDialogo({ tipo: 'novo' })} disabled={!podeNovo} title={acoes.novo.tipo === 'indisponivel' ? acoes.novo.motivo : undefined}>
            <Plus className="mr-1 h-4 w-4" /> Novo {config.singular}
          </Button>
        }
      />
      {aviso}

      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="grade-busca" className="sr-only">Buscar</label>
          <Input id="grade-busca" placeholder="Buscar…" value={textoBusca} onChange={(e) => digitarBusca(e.target.value)} />
        </div>
        {config.filtros.map((f) => (
          <div key={f.id} className="flex flex-col">
            <label htmlFor={`f-${f.id}`} className="mb-0.5 text-xs text-[var(--ds-text-3)]">{f.label}</label>
            {f.tipo === 'opcoes' ? (
              <select id={`f-${f.id}`} className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={params.filtros[f.id] ?? ''} onChange={(e) => mudar({ filtros: { ...params.filtros, [f.id]: e.target.value } })}>
                <option value="">Todos</option>
                {f.opcoes?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <Input id={`f-${f.id}`} type={f.tipo === 'aPartirDe' ? 'date' : 'text'} className="h-9 w-40" value={params.filtros[f.id] ?? ''} onChange={(e) => mudar({ filtros: { ...params.filtros, [f.id]: e.target.value } })} />
            )}
          </div>
        ))}
        {config.camposAvancados?.length ? <PainelBuscaAvancada campos={config.camposAvancados} valor={params.avancada ?? BUSCA_AVANCADA_VAZIA} aplicar={(b) => mudar({ avancada: b })} /> : null}
        <FiltrosSalvos entidade={config.entidade} consultaAtual={estadoParaUrl({ ...params, pagina: 1 }, config)} aplicar={aplicarSalvo} />
        {temFiltro && <Button variant="ghost" size="sm" onClick={limpar}>Limpar filtros</Button>}
        <div className="ml-auto flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline" size="sm"><Columns3 className="mr-1 h-4 w-4" /> Colunas</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {config.colunas.map((c) => (
                <DropdownMenuCheckboxItem key={c.id} checked={visiveis.includes(c.id)} disabled={visiveis.length === 1 && visiveis.includes(c.id)} onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(on) => salvarColunas(on ? [...visiveis, c.id] : visiveis.filter((id) => id !== c.id))}>
                  {c.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" onClick={exportar}><Download className="mr-1 h-4 w-4" /> Exportar CSV</Button>
        </div>
      </div>

      {error && <DsAlert variant="danger" className="mb-3">Não foi possível carregar a lista. <button className="underline" onClick={() => refetch()}>Tentar de novo</button></DsAlert>}

      <div className={cn('overflow-x-auto rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface)]', isFetching && !isLoading && 'opacity-80')}>
        <table className="w-full text-sm">
          <thead className="bg-[var(--ds-surface-2)] text-left text-[var(--ds-text-2)]">
            <tr>
              <th className="w-10 px-3 py-2"><Checkbox aria-label="Marcar todos da página" checked={todasMarcadas} onCheckedChange={(on) => setSelecionadas(on ? new Set(linhas.map(config.idDe)) : new Set())} /></th>
              {colunas.map((c) => {
                const ativa = c.ordenarPor && params.ordem.col === c.ordenarPor
                return (
                  <th key={c.id} style={{ minWidth: c.width }} className={cn('px-3 py-2 font-medium', c.direita && 'text-right', arrastando === c.id && 'opacity-50')}
                    draggable onDragStart={(e) => { setArrastando(c.id); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setArrastando(null)}
                    onDragOver={(e) => { if (arrastando) e.preventDefault() }}
                    onDrop={(e) => { e.preventDefault(); if (arrastando) salvarColunas(moverColuna(visiveis, arrastando, c.id)); setArrastando(null) }}
                    onKeyDown={(e) => { if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); salvarColunas(deslocarColuna(visiveis, c.id, e.key === 'ArrowLeft' ? -1 : 1)) } }}
                    title="Arraste para mudar a ordem (ou Alt + setas)" aria-sort={ativa ? (params.ordem.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.ordenarPor ? (
                      <button className="inline-flex items-center gap-1 hover:text-[var(--ds-text)]" onClick={() => ordenar(c.ordenarPor as string)}>
                        {c.label}{ativa ? (params.ordem.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                      </button>
                    ) : c.label}
                  </th>
                )
              })}
              <th className="w-36 px-3 py-2 text-right font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="border-t border-[var(--ds-border)]"><td colSpan={colunas.length + 2} className="px-3 py-3"><div className="h-4 animate-pulse rounded bg-[var(--ds-surface-3)]" /></td></tr>
            ))}
            {!isLoading && linhas.map((l) => {
              const id = config.idDe(l)
              const pEditar = acoes.editar.tipo === 'dialogo' ? acoes.editar.pode(l) : acoes.editar.motivo
              return (
                <tr key={id} className={cn('border-t border-[var(--ds-border)] hover:bg-[var(--ds-surface-2)]', selecionadas.has(id) && 'bg-[var(--ds-primary-dim)]')}>
                  <td className="px-3 py-2"><Checkbox aria-label={`Marcar ${config.nomeDe(l)}`} checked={selecionadas.has(id)} onCheckedChange={() => alternar(id)} /></td>
                  {colunas.map((c) => (
                    <td key={c.id} className={cn('px-3 py-2', c.direita && 'text-right', c.mono && 'font-mono')}>{c.render ? c.render(l) : c.texto(l)}</td>
                  ))}
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      {acoes.acoesLinha?.map((a) => {
                        const p = a.pode(l)
                        return <Button key={a.id} variant="ghost" size="sm" aria-label={a.rotulo(l)} title={p === true ? a.rotulo(l) : p} disabled={p !== true} onClick={() => a.onClick(l)}><a.icone className="h-4 w-4" /></Button>
                      })}
                      {acoes.detalhes && <Button variant="ghost" size="sm" aria-label={`Detalhes de ${config.nomeDe(l)}`} title="Detalhes" onClick={() => setDialogo({ tipo: 'detalhes', linha: l })}><Eye className="h-4 w-4" /></Button>}
                      {acoes.subitens?.map((si) => {
                        const p = si.pode ? si.pode(l) : true
                        return <Button key={si.id} variant="ghost" size="sm" aria-label={`${si.rotulo} de ${config.nomeDe(l)}`} title={p === true ? si.rotulo : p} disabled={p !== true} onClick={() => setDialogo({ tipo: 'subitem', linha: l, id: si.id })}><si.icone className="h-4 w-4" /></Button>
                      })}
                      <Button variant="ghost" size="sm" aria-label={`Editar ${config.nomeDe(l)}`} title={motivo(pEditar) ?? 'Editar'} disabled={pEditar !== true || acoes.editar.tipo !== 'dialogo'} onClick={() => setDialogo({ tipo: 'editar', linha: l })}><Pencil className="h-4 w-4" /></Button>
                      {excluir && (
                        <Button variant="ghost" size="sm" aria-label={`${excluir.textos?.verbo ?? 'Excluir'} ${config.nomeDe(l)}`} title={motivo(excluir.pode(l)) ?? (excluir.textos?.verbo ?? 'Excluir')} disabled={excluir.pode(l) !== true} onClick={() => setDialogo({ tipo: 'excluir', linhas: [l] })}><Trash2 className="h-4 w-4" /></Button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!isLoading && linhas.length === 0 && !error && (
          <DsEmptyState title={temFiltro ? 'Nada encontrado' : `Nenhum ${config.singular} ainda`} description={temFiltro ? 'Tente outros termos ou limpe os filtros.' : undefined} />
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--ds-text-2)]">
        <div className="flex items-center gap-2">
          {marcadas.length > 0 ? (
            <>
              <span>{marcadas.length} marcado(s)</span>
              {acoes.lote && <Button size="sm" variant="outline" onClick={() => setDialogo({ tipo: 'lote' })}>Editar em lote</Button>}
              {excluir && <Button size="sm" variant="outline" onClick={() => setDialogo({ tipo: 'excluir', linhas: marcadas })}>{excluir.textos?.verbo ?? 'Excluir selecionados'}</Button>}
            </>
          ) : <span>{textoRegistros(params.pagina, params.tamanho, total, linhas.length)}</span>}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="grade-tam" className="sr-only">Linhas por página</label>
          <select id="grade-tam" className="h-8 rounded-md border border-input bg-background px-2" value={params.tamanho} onChange={(e) => mudar({ tamanho: Number(e.target.value) })}>
            {TAMANHOS_PAGINA.map((t) => <option key={t} value={t}>{t} por página</option>)}
          </select>
          <Button size="sm" variant="outline" disabled={params.pagina <= 1} onClick={() => setParams({ ...params, pagina: params.pagina - 1 })}>Anterior</Button>
          <span>Página {params.pagina} de {npag}</span>
          <Button size="sm" variant="outline" disabled={params.pagina >= npag} onClick={() => setParams({ ...params, pagina: params.pagina + 1 })}>Próxima</Button>
        </div>
      </div>

      {dialogo?.tipo === 'novo' && acoes.novo.tipo === 'dialogo' && (
        <DialogoFormulario titulo={`Novo ${config.singular}`} fechar={() => setDialogo(null)}>
          {acoes.novo.render(() => { setDialogo(null); invalidar() })}
        </DialogoFormulario>
      )}
      {dialogo?.tipo === 'editar' && acoes.editar.tipo === 'dialogo' && (
        <DialogoFormulario titulo={`Editar ${config.singular}`} fechar={() => setDialogo(null)}>
          {acoes.editar.render(dialogo.linha, () => { setDialogo(null); invalidar() })}
        </DialogoFormulario>
      )}
      {dialogo?.tipo === 'detalhes' && acoes.detalhes && (
        <DialogoLinha titulo={`${acoes.detalhes.rotulo ?? 'Detalhes'} — ${config.nomeDe(dialogo.linha)}`} fechar={() => setDialogo(null)}
          abas={[{ id: 'detalhes', rotulo: acoes.detalhes.rotulo ?? 'Detalhes', conteudo: acoes.detalhes.render(dialogo.linha) }]} />
      )}
      {dialogo?.tipo === 'subitem' && (() => {
        const si = acoes.subitens?.find((x) => x.id === dialogo.id)
        if (!si) return null
        const linha = dialogo.linha
        const abas = [{ id: 'ver', rotulo: 'Ver', conteudo: si.ver(linha) }]
        if (si.cadastrar) abas.push({ id: 'cadastrar', rotulo: 'Cadastrar', conteudo: si.cadastrar(linha, () => invalidar()) })
        return <DialogoLinha titulo={`${si.rotulo} — ${config.nomeDe(linha)}`} fechar={() => setDialogo(null)} abas={abas} />
      })()}
      {dialogo?.tipo === 'excluir' && excluir && (
        <DialogoExcluir aberto linhas={dialogo.linhas} acao={excluir} singular={config.singular} idDe={config.idDe} nomeDe={config.nomeDe}
          fechar={() => setDialogo(null)} aoConcluir={(r) => aoConcluir(r, excluir.textos?.feito ?? 'excluído(s)')} />
      )}
      {dialogo?.tipo === 'lote' && acoes.lote && (
        <DialogoLote aberto linhas={marcadas} acao={acoes.lote} idDe={config.idDe} nomeDe={config.nomeDe}
          fechar={() => setDialogo(null)} aoConcluir={(r) => aoConcluir(r, 'alterado(s)')} />
      )}
    </div>
  )
}

function DialogoFormulario({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) fechar() }}>
      <DialogContent>
        <DialogTitle>{titulo}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  )
}
