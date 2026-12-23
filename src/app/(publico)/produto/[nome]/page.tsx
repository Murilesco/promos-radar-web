import type { Metadata } from 'next'
import Link from 'next/link'
import { Bell, ShoppingBag } from 'lucide-react'
import { DsBadge } from '@/components/ds/data/ds-badge'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { DsEmptyState } from '@/components/ds/feedback/ds-empty-state'
import { DsCard } from '@/components/ds/layout/ds-card'
import { GraficoHistorico } from '@/components/promos/GraficoHistorico'
import { HistoricoOfertas } from '@/components/promos/HistoricoOfertas'
import { ofertasDoProduto, produtoPorNome, type ProdutoDetalhe } from '@/lib/promos/consultas'
import { formatarData, formatarPreco, formatarTempo } from '@/lib/promos/formatar'
import { ehComboOuAcessorio, resumirHistorico, type ResumoHistorico } from '@/lib/promos/historico'
import type { Oferta } from '@/lib/promos/tipos'
import { log } from '@/lib/log'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ nome: string }> }

// preços mudam ao longo do dia: a página é refeita no máximo a cada 5 minutos
export const revalidate = 300

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const nome = decodeURIComponent((await params).nome)
  return { title: `${nome} — histórico de preço` }
}

const AVALIACAO: Record<NonNullable<ResumoHistorico['avaliacao']>, { texto: string; variante: 'success' | 'muted' | 'danger' }> = {
  abaixo: { texto: 'Último preço abaixo do normal', variante: 'success' },
  na_media: { texto: 'Último preço na média', variante: 'muted' },
  acima: { texto: 'Último preço acima do normal', variante: 'danger' },
}

function Destaque({ rotulo, valor, detalhe, principal }: { rotulo: string; valor: string; detalhe?: string; principal?: boolean }) {
  return (
    <div>
      <p className="text-xs text-[var(--ds-text-3)]">{rotulo}</p>
      <p className={cn('font-bold', principal ? 'text-3xl text-[var(--ds-primary)]' : 'text-xl')}>{valor}</p>
      {detalhe && <p className="text-xs text-[var(--ds-text-3)]">{detalhe}</p>}
    </div>
  )
}

function Cabecalho({ nome, produto, ofertas, resumo }: { nome: string; produto: ProdutoDetalhe | null; ofertas: Oferta[]; resumo: ResumoHistorico | null }) {
  const lojas = new Set(ofertas.map((o) => o.loja_nome).filter(Boolean)).size
  const alerta = `/alertas?termo=${encodeURIComponent(produto?.nome_canonico ?? nome)}${resumo ? `&preco=${resumo.menor.preco}` : ''}`
  const loja = (l: string | null) => (l ? ` · ${l}` : '')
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
          {!produto && <DsBadge variant="muted">Busca pelo texto das ofertas</DsBadge>}
        </div>
        <h1 className="text-xl font-bold leading-snug">{produto?.nome_canonico ?? nome}</h1>
        {resumo && (
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <Destaque principal rotulo="Menor preço já visto" valor={formatarPreco(resumo.menor.preco)} detalhe={`em ${formatarData(resumo.menor.data_criacao)}${loja(resumo.menor.loja_nome)}`} />
            <Destaque rotulo="Último preço visto" valor={formatarPreco(resumo.ultimo.preco)} detalhe={`${formatarTempo(resumo.ultimo.data_criacao)}${loja(resumo.ultimo.loja_nome)}`} />
            <Destaque rotulo="Preço comum (mediana)" valor={formatarPreco(resumo.mediana)} />
          </div>
        )}
        {resumo?.avaliacao && (
          <div><DsBadge variant={AVALIACAO[resumo.avaliacao].variante}>{AVALIACAO[resumo.avaliacao].texto}</DsBadge></div>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-3">
          <p className="text-sm text-[var(--ds-text-3)]">
            {ofertas.length} oferta{ofertas.length === 1 ? '' : 's'}
            {lojas > 0 && ` em ${lojas} loja${lojas === 1 ? '' : 's'}`}
            {resumo && ` desde ${formatarData(ofertas.reduce((a, o) => (o.data_criacao && o.data_criacao < a ? o.data_criacao : a), resumo.ultimo.data_criacao))}`}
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

  // combos («TV + Soundbar») e acessórios que citam o produto não entram no menor preço nem no gráfico
  const busca = produto?.nome_canonico ?? nome
  const principais = ofertas.filter((o) => !ehComboOuAcessorio(o.produto, busca))
  const outras = ofertas.filter((o) => ehComboOuAcessorio(o.produto, busca))
  const resumo = resumirHistorico(principais)

  return (
    <div className="space-y-6">
      <nav aria-label="Caminho" className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ds-text-3)]">
        <Link href="/" className="hover:text-[var(--ds-primary)]">Produtos</Link>
        {produto?.categoria && <><span>/</span><span>{produto.categoria}</span></>}
        <span>/</span>
        <span className="max-w-[240px] truncate font-medium text-[var(--ds-text-2)]">{busca}</span>
      </nav>

      <Cabecalho nome={nome} produto={produto} ofertas={principais} resumo={resumo} />

      {principais.length > 1 && <GraficoHistorico ofertas={principais.map(({ preco, data_criacao }) => ({ preco, data_criacao }))} />}

      {ofertas.length === 0 ? (
        <DsEmptyState
          title="Nenhuma oferta encontrada para este produto"
          description="Crie um alerta e avisamos quando aparecer."
          action={<Link href={`/alertas?termo=${encodeURIComponent(nome)}`} className="text-sm font-medium text-[var(--ds-primary)] underline">Criar alerta</Link>}
        />
      ) : (
        <HistoricoOfertas ofertas={principais} outras={outras} />
      )}
    </div>
  )
}
