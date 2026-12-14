import type { Metadata } from 'next'
import Link from 'next/link'
import { Bell, ExternalLink, ShoppingBag } from 'lucide-react'
import { DsBadge } from '@/components/ds/data/ds-badge'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { DsEmptyState } from '@/components/ds/feedback/ds-empty-state'
import { DsCard } from '@/components/ds/layout/ds-card'
import { GraficoHistorico } from '@/components/promos/GraficoHistorico'
import { ofertasDoProduto, produtoPorNome, type ProdutoDetalhe } from '@/lib/promos/consultas'
import { descontoPercentual, formatarDataHora, formatarPreco, formatarTempo, linkSeguro } from '@/lib/promos/formatar'
import { logoUrl } from '@/lib/promos/lojas'
import type { Oferta } from '@/lib/promos/tipos'
import { log } from '@/lib/log'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ nome: string }> }

// preços mudam ao longo do dia: a página é refeita no máximo a cada 5 minutos
export const revalidate = 300

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const nome = decodeURIComponent((await params).nome)
  return { title: `${nome} — menor preço` }
}

function LinhaOferta({ oferta, melhor }: { oferta: Oferta; melhor: boolean }) {
  const link = linkSeguro(oferta.link)
  const desconto = descontoPercentual(oferta.preco, oferta.preco_de)
  const logo = logoUrl(oferta.loja_nome, 32)
  return (
    <DsCard padding="none" className={cn('overflow-hidden', melhor && 'border-[var(--ds-primary)]')}>
      {melhor && <div className="bg-[var(--ds-primary-dim)] px-4 py-1.5 text-xs font-semibold text-[var(--ds-primary)]">MENOR PREÇO</div>}
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 sm:w-44 sm:shrink-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--ds-border)] bg-[var(--ds-surface-2)] text-xs font-bold">
              {/* ícone do site da loja (serviço de favicons do Google) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logo ? <img src={logo} alt="" width={20} height={20} /> : (oferta.loja_nome ?? 'L').charAt(0).toUpperCase()}
            </span>
            <div>
              <p className="text-sm font-semibold leading-none">{oferta.loja_nome ?? 'Loja'}</p>
              <p className="mt-1 text-xs text-[var(--ds-text-3)]">
                Visto em {formatarDataHora(oferta.data_criacao)} · {formatarTempo(oferta.data_criacao)}
              </p>
            </div>
          </div>
          <div className="flex flex-1 flex-wrap items-baseline gap-2">
            <span className={cn('text-2xl font-bold', melhor && 'text-[var(--ds-primary)]')}>{formatarPreco(oferta.preco)}</span>
            {desconto && <span className="text-sm text-[var(--ds-text-3)] line-through">{formatarPreco(oferta.preco_de)}</span>}
            {desconto && <DsBadge variant="danger">-{desconto}%</DsBadge>}
          </div>
          {link ? (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={cn(
                'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-semibold',
                melhor ? 'bg-[var(--ds-primary)] text-[var(--ds-primary-fg)]' : 'border border-[var(--ds-border-2)] hover:bg-[var(--ds-surface-2)]',
              )}
            >
              Ir à loja <ExternalLink aria-hidden className="h-4 w-4" />
            </a>
          ) : (
            <span className="shrink-0 rounded-lg bg-[var(--ds-surface-2)] px-5 py-2.5 text-sm text-[var(--ds-text-3)]">Link indisponível</span>
          )}
        </div>
        {oferta.produto && (
          <div className="rounded-lg bg-[var(--ds-surface-2)] px-3 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ds-text-3)]">Texto do anúncio</p>
            <p className="line-clamp-3 text-xs text-[var(--ds-text-2)]">{oferta.produto}</p>
          </div>
        )}
      </div>
    </DsCard>
  )
}

function Cabecalho({ nome, produto, ofertas }: { nome: string; produto: ProdutoDetalhe | null; ofertas: Oferta[] }) {
  const precos = ofertas.map((o) => o.preco).filter((p): p is number => p !== null && p > 0)
  const menor = precos.length ? Math.min(...precos) : null
  const lojas = new Set(ofertas.map((o) => o.loja_nome).filter(Boolean)).size
  const alerta = `/alertas?termo=${encodeURIComponent(produto?.nome_canonico ?? nome)}${menor !== null ? `&preco=${menor}` : ''}`
  return (
    <DsCard className="flex flex-col gap-6 sm:flex-row">
      <div className="flex h-44 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface-2)] sm:w-44">
        {produto?.ml_thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={produto.ml_thumbnail} alt={produto.nome_canonico} className="h-full w-full object-contain p-3" />
        ) : (
          <ShoppingBag aria-hidden className="h-16 w-16 text-[var(--ds-text-4)]" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          {produto?.categoria && <DsBadge variant="muted">{produto.categoria}</DsBadge>}
          {produto?.marca && <DsBadge variant="info">{produto.marca}</DsBadge>}
          {produto?.variante && <DsBadge variant="default">{produto.variante}</DsBadge>}
        </div>
        <h1 className="text-xl font-bold leading-snug">{produto?.nome_canonico ?? nome}</h1>
        {menor !== null && (
          <div>
            <p className="text-xs text-[var(--ds-text-3)]">Menor preço encontrado</p>
            <p className="text-3xl font-bold text-[var(--ds-primary)]">{formatarPreco(menor)}</p>
          </div>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-3">
          <p className="text-sm text-[var(--ds-text-3)]">
            {ofertas.length} oferta{ofertas.length === 1 ? '' : 's'}
            {lojas > 0 && ` em ${lojas} loja${lojas === 1 ? '' : 's'}`}
            {ofertas[0] && ` · última ${formatarTempo(ofertas[0].data_criacao)}`}
          </p>
          <Link href={alerta} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ds-primary-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--ds-primary)]">
            <Bell aria-hidden className="h-3.5 w-3.5" /> Criar alerta de preço
          </Link>
        </div>
      </div>
    </DsCard>
  )
}

export default async function PaginaProduto({ params }: Props) {
  const nome = decodeURIComponent((await params).nome)
  let produto: ProdutoDetalhe | null = null
  let ofertas: Oferta[] = []
  try {
    produto = await produtoPorNome(nome)
    ofertas = await ofertasDoProduto(produto, nome)
  } catch (e) {
    log.error('produto', 'falha ao carregar a página de produto', { nome, erro: e })
    return (
      <DsAlert variant="danger" title="Não foi possível carregar este produto">
        Atualize a página em alguns instantes. <Link href="/" className="underline">Voltar aos produtos</Link>
      </DsAlert>
    )
  }

  const ordenadas = [...ofertas].sort((a, b) => (a.preco ?? Infinity) - (b.preco ?? Infinity))

  return (
    <div className="space-y-6">
      <nav aria-label="Caminho" className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ds-text-3)]">
        <Link href="/" className="hover:text-[var(--ds-primary)]">Produtos</Link>
        {produto?.categoria && <><span>/</span><span>{produto.categoria}</span></>}
        <span>/</span>
        <span className="max-w-[240px] truncate font-medium text-[var(--ds-text-2)]">{produto?.nome_canonico ?? nome}</span>
      </nav>

      <Cabecalho nome={nome} produto={produto} ofertas={ofertas} />

      {ofertas.length > 1 && <GraficoHistorico ofertas={ofertas.map(({ preco, data_criacao }) => ({ preco, data_criacao }))} />}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Onde comprar</h2>
          <span className="text-xs text-[var(--ds-text-3)]">do menor ao maior preço</span>
        </div>
        {ordenadas.length === 0 ? (
          <DsEmptyState
            title="Nenhuma oferta encontrada para este produto"
            description="Crie um alerta e avisamos quando aparecer."
            action={<Link href={`/alertas?termo=${encodeURIComponent(nome)}`} className="text-sm font-medium text-[var(--ds-primary)] underline">Criar alerta</Link>}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {ordenadas.map((o, i) => <LinhaOferta key={o.id} oferta={o} melhor={i === 0} />)}
          </div>
        )}
      </section>
    </div>
  )
}
