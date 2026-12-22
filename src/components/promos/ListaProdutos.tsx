'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { History, LayoutGrid, Grid3x3, List, Search } from 'lucide-react'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { DsEmptyState } from '@/components/ds/feedback/ds-empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CardProduto, type Visualizacao } from './CardProduto'
import { PROMOS_KEYS } from '@/lib/promos/chaves'
import { formatarData, formatarPreco, formatarTempo } from '@/lib/promos/formatar'
import type { ResumoHistorico } from '@/lib/promos/historico'
import type { OrdemProdutos, ProdutoComOfertas } from '@/lib/promos/tipos'
import { cn } from '@/lib/utils'

const TAMANHO_PAGINA = 24 // mesmo valor de lib/promos/consultas.ts

const ORDENS: { id: OrdemProdutos; rotulo: string }[] = [
  { id: 'relevancia', rotulo: 'Mais relevantes' },
  { id: 'recente', rotulo: 'Mais recentes' },
  { id: 'menor_preco', rotulo: 'Menor preço' },
  { id: 'mais_ofertas', rotulo: 'Mais ofertas' },
]

const VISUALIZACOES: { id: Visualizacao; rotulo: string; Icone: typeof List }[] = [
  { id: 'grade', rotulo: 'Grade', Icone: LayoutGrid },
  { id: 'compacto', rotulo: 'Compacto', Icone: Grid3x3 },
  { id: 'lista', rotulo: 'Lista', Icone: List },
]

const CLASSE_GRADE: Record<Visualizacao, string> = {
  grade: 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
  compacto: 'grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7',
  lista: 'flex flex-col gap-2',
}

async function buscarPagina(busca: string, ordem: OrdemProdutos, offset: number): Promise<ProdutoComOfertas[]> {
  const params = new URLSearchParams({ ordem, offset: String(offset) })
  if (busca) params.set('busca', busca)
  const r = await fetch(`/api/produtos?${params}`)
  if (!r.ok) throw new Error('Não foi possível carregar os produtos.')
  return r.json()
}

async function buscarHistorico(busca: string): Promise<{ total: number; resumo: ResumoHistorico | null }> {
  const r = await fetch(`/api/historico?${new URLSearchParams({ busca })}`)
  if (!r.ok) throw new Error('Não foi possível carregar o histórico.')
  return r.json()
}

/**
 * Menor preço já visto pelo texto das ofertas, inclusive as que não estão ligadas a um produto do catálogo
 * (ex.: «q990h»). Some quando não há oferta; erro não atrapalha a lista.
 */
function ResumoDaBusca({ busca }: { busca: string }) {
  const { data } = useQuery({ queryKey: PROMOS_KEYS.historico(busca), queryFn: () => buscarHistorico(busca) })
  const resumo = data?.resumo
  if (!resumo) return null
  return (
    <Link
      href={`/produto/${encodeURIComponent(busca)}`}
      className="flex flex-col gap-1 rounded-xl border border-[var(--ds-primary)] bg-[var(--ds-primary-dim)] p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="flex items-start gap-2">
        <History aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ds-primary)]" />
        <span>
          Menor preço já visto para «{busca}»: <strong className="text-[var(--ds-primary)]">{formatarPreco(resumo.menor.preco)}</strong>
          {' '}em {formatarData(resumo.menor.data_criacao)}{resumo.menor.loja_nome && ` (${resumo.menor.loja_nome})`}
          <span className="text-[var(--ds-text-3)]"> · {data.total} oferta{data.total === 1 ? '' : 's'} · última {formatarTempo(resumo.ultimo.data_criacao)} por {formatarPreco(resumo.ultimo.preco)}</span>
        </span>
      </span>
      <span className="shrink-0 font-semibold text-[var(--ds-primary)]">Ver histórico →</span>
    </Link>
  )
}

const ORDENS_VALIDAS = new Set<string>(ORDENS.map((o) => o.id))

export function ListaProdutos() {
  // busca e ordem ficam no endereço (?q=&ordem=): dá para voltar, recarregar e mandar o link para alguém
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [texto, setTexto] = useState(() => params.get('q') ?? '')
  const [busca, setBusca] = useState(() => (params.get('q') ?? '').trim())
  const [ordem, setOrdem] = useState<OrdemProdutos>(() => {
    const o = params.get('ordem')
    return o && ORDENS_VALIDAS.has(o) ? (o as OrdemProdutos) : 'relevancia'
  })
  const [visualizacao, setVisualizacao] = useState<Visualizacao>('grade')
  const sentinela = useRef<HTMLDivElement>(null)

  // espera a pessoa parar de digitar antes de buscar
  useEffect(() => {
    const t = setTimeout(() => setBusca(texto.trim()), 400)
    return () => clearTimeout(t)
  }, [texto])

  useEffect(() => {
    const novo = new URLSearchParams()
    if (busca) novo.set('q', busca)
    if (ordem !== 'relevancia') novo.set('ordem', ordem)
    const qs = novo.toString()
    if (qs !== params.toString()) router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [busca, ordem, pathname, params, router])

  // «Mais relevantes» só existe com texto buscado; sem busca, a lista abre pelas mais recentes
  const ordemEfetiva: OrdemProdutos = !busca && ordem === 'relevancia' ? 'recente' : ordem
  const ordensVisiveis = busca ? ORDENS : ORDENS.filter((o) => o.id !== 'relevancia')

  const consulta = useInfiniteQuery({
    queryKey: PROMOS_KEYS.produtos(busca, ordemEfetiva),
    queryFn: ({ pageParam }) => buscarPagina(busca, ordemEfetiva, pageParam),
    initialPageParam: 0,
    getNextPageParam: (ultima, todas) => (ultima.length === TAMANHO_PAGINA ? todas.length * TAMANHO_PAGINA : undefined),
  })
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = consulta

  useEffect(() => {
    const el = sentinela.current
    if (!el) return
    const obs = new IntersectionObserver((e) => { if (e[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) void fetchNextPage() }, { rootMargin: '400px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [fetchNextPage, hasNextPage, isFetchingNextPage])

  const produtos = consulta.data?.pages.flat() ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ds-text-3)]" />
          <Input
            aria-label="Buscar produto"
            placeholder="Buscar produto ou marca (ex.: air fryer mondial)"
            className="pl-9"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </div>
        <div className="flex gap-1" role="group" aria-label="Ordenar por">
          {ordensVisiveis.map((o) => (
            <Button key={o.id} size="sm" variant={ordemEfetiva === o.id ? 'default' : 'outline'} aria-pressed={ordemEfetiva === o.id} onClick={() => setOrdem(o.id)}>
              {o.rotulo}
            </Button>
          ))}
        </div>
      </div>

      {busca && <ResumoDaBusca busca={busca} />}

      <div className="flex items-center justify-between text-xs text-[var(--ds-text-3)]">
        <span>{consulta.isSuccess ? `${produtos.length}${hasNextPage ? '+' : ''} produtos` : ''}</span>
        <div className="flex gap-1" role="group" aria-label="Visualização">
          {VISUALIZACOES.map(({ id, rotulo, Icone }) => (
            <button
              key={id}
              type="button"
              title={rotulo}
              aria-label={rotulo}
              aria-pressed={visualizacao === id}
              onClick={() => setVisualizacao(id)}
              className={cn('rounded-md p-1.5', visualizacao === id ? 'bg-[var(--ds-primary-dim)] text-[var(--ds-primary)]' : 'hover:bg-[var(--ds-surface-2)]')}
            >
              <Icone className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {consulta.isPending ? (
        <div className={CLASSE_GRADE[visualizacao]}>
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className={visualizacao === 'lista' ? 'h-20' : 'aspect-[3/4]'} />
          ))}
        </div>
      ) : consulta.isError ? (
        <DsAlert variant="danger">
          {consulta.error.message}{' '}
          <button type="button" className="underline" onClick={() => void consulta.refetch()}>Tentar de novo</button>
        </DsAlert>
      ) : produtos.length === 0 ? (
        <DsEmptyState
          title={busca ? `Nenhum produto do catálogo para «${busca}»` : 'Nenhum produto com ofertas no momento'}
          description={busca ? 'Se houver ofertas com esse texto, o histórico aparece no quadro acima. Tente também só a marca ou o modelo.' : 'Volte mais tarde: as ofertas chegam ao longo do dia.'}
        />
      ) : (
        <>
          <div className={CLASSE_GRADE[visualizacao]}>
            {produtos.map((p) => <CardProduto key={p.id} produto={p} visualizacao={visualizacao} />)}
          </div>
          <div ref={sentinela} className="flex h-16 items-center justify-center text-sm text-[var(--ds-text-3)]">
            {isFetchingNextPage ? 'Carregando mais…' : !hasNextPage ? 'Fim dos resultados' : null}
          </div>
        </>
      )}
    </div>
  )
}
