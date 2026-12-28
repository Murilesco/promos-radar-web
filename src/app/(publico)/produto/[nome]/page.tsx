import type { Metadata } from 'next'
import Link from 'next/link'
import { Bell, ExternalLink, Search } from 'lucide-react'
import { DsBadge } from '@/components/ds/data/ds-badge'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { DsEmptyState } from '@/components/ds/feedback/ds-empty-state'
import { DsCard } from '@/components/ds/layout/ds-card'
import { GaleriaFotos } from '@/components/promos/GaleriaFotos'
import { GraficoHistorico } from '@/components/promos/GraficoHistorico'
import { HistoricoOfertas } from '@/components/promos/HistoricoOfertas'
import { ofertasDoProduto, produtoPorNome, type ProdutoDetalhe } from '@/lib/promos/consultas'
import { formatarData, formatarPreco, formatarTempo } from '@/lib/promos/formatar'
import { ehComboOuAcessorio, nomeDoProduto, resumirHistorico, type ResumoHistorico } from '@/lib/promos/historico'
import { preencherLojas } from '@/lib/promos/loja-pelo-link'
import { pesquisasDePreco } from '@/lib/promos/pesquisa-externa'
import { referenciaDoProduto, type ReferenciaMl } from '@/lib/promos/referencia-ml'
import type { Oferta } from '@/lib/promos/tipos'
import { log } from '@/lib/log'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ nome: string }> }

// preços mudam ao longo do dia: a página é refeita no máximo a cada 5 minutos
export const revalidate = 300

// lista vazia = nenhum produto montado na publicação, mas cada um fica guardado (ISR) depois da 1ª visita;
// sem isto a rota com [nome] era montada do zero a cada visita (1–2 s, 28/12/2026)
export function generateStaticParams(): { nome: string }[] {
  return []
}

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

/** «Preço agora»: a pesquisa pronta nos comparadores e lojas (o site não raspa preço de terceiros). */
function PrecoAgora({ termo, referencia }: { termo: string; referencia: ReferenciaMl | null }) {
  return (
    <div className="rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface-2)] p-3">
      <p className="flex items-center gap-1.5 text-sm font-semibold"><Search aria-hidden className="h-4 w-4" /> Preço agora</p>
      <p className="mb-2 text-xs text-[var(--ds-text-3)]">Pesquisa pronta, aberta numa aba nova.</p>
      <div className="flex flex-wrap gap-2">
        {referencia?.link_ml && (
          <a href={referencia.link_ml} target="_blank" rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ds-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--ds-primary-fg)]">
            Mercado Livre{referencia.preco_ml ? `: ${formatarPreco(referencia.preco_ml)}` : ''} <ExternalLink aria-hidden className="h-3.5 w-3.5" />
          </a>
        )}
        {/* com a página do produto no Mercado Livre, a pesquisa genérica lá seria repetida */}
        {pesquisasDePreco(termo).filter((p) => !(referencia?.link_ml && p.nome === 'Mercado Livre')).map((p) => (
          <a key={p.nome} href={p.url} target="_blank" rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ds-border-2)] bg-[var(--ds-surface)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--ds-surface-2)]">
            {p.nome} <ExternalLink aria-hidden className="h-3.5 w-3.5" />
          </a>
        ))}
      </div>
    </div>
  )
}

function Cabecalho({ nome, titulo, produto, referencia, ofertas, resumo }: {
  nome: string; titulo: string; produto: ProdutoDetalhe | null; referencia: ReferenciaMl | null; ofertas: Oferta[]; resumo: ResumoHistorico | null
}) {
  const lojas = new Set(ofertas.map((o) => o.loja_nome).filter(Boolean)).size
  const alerta = `/alertas?termo=${encodeURIComponent(produto?.nome_canonico ?? nome)}${resumo ? `&preco=${resumo.menor.preco}` : ''}`
  const loja = (l: string | null) => (l ? ` · ${l}` : '')
  const fotos = referencia?.fotos.length ? referencia.fotos : produto?.ml_thumbnail ? [produto.ml_thumbnail] : []
  const marca = referencia?.marca ?? produto?.marca ?? null
  return (
    <DsCard className="grid gap-6 md:grid-cols-[280px_1fr]">
      <GaleriaFotos fotos={fotos} nome={titulo} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">
          {marca && <DsBadge variant="info">{marca}</DsBadge>}
          {referencia?.modelo && <DsBadge variant="default">Modelo {referencia.modelo}</DsBadge>}
          {produto?.categoria && <DsBadge variant="muted">{produto.categoria}</DsBadge>}
          {!produto && <DsBadge variant="muted">Busca: {nome}</DsBadge>}
        </div>
        <h1 className="text-xl font-bold leading-snug sm:text-2xl">{titulo}</h1>
        {resumo ? (
          <>
            <div className="flex flex-wrap gap-x-8 gap-y-3">
              <Destaque principal rotulo="Menor preço já visto" valor={formatarPreco(resumo.menor.preco)} detalhe={`em ${formatarData(resumo.menor.data_criacao)}${loja(resumo.menor.loja_nome)}`} />
              <Destaque rotulo="Último preço visto" valor={formatarPreco(resumo.ultimo.preco)} detalhe={`${formatarTempo(resumo.ultimo.data_criacao)}${loja(resumo.ultimo.loja_nome)}`} />
              <Destaque rotulo="Preço comum (mediana)" valor={formatarPreco(resumo.mediana)} />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {resumo.avaliacao && <DsBadge variant={AVALIACAO[resumo.avaliacao].variante}>{AVALIACAO[resumo.avaliacao].texto}</DsBadge>}
              <p className="text-sm text-[var(--ds-text-3)]">
                {ofertas.length} oferta{ofertas.length === 1 ? '' : 's'}
                {lojas > 0 && ` em ${lojas} loja${lojas === 1 ? '' : 's'}`}
                {` desde ${formatarData(ofertas.reduce((a, o) => (o.data_criacao && o.data_criacao < a ? o.data_criacao : a), resumo.ultimo.data_criacao))}`}
              </p>
            </div>
          </>
        ) : (
          <p className="text-sm text-[var(--ds-text-3)]">Ainda não vimos oferta deste produto nos canais acompanhados.</p>
        )}
        <div>
          <Link href={alerta} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ds-primary-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--ds-primary)]">
            <Bell aria-hidden className="h-3.5 w-3.5" /> Criar alerta de preço
          </Link>
        </div>
        <PrecoAgora termo={titulo.length <= 80 ? titulo : nome} referencia={referencia} />
      </div>
    </DsCard>
  )
}

/** Descrição e ficha técnica do catálogo do Mercado Livre. */
function SobreProduto({ referencia }: { referencia: ReferenciaMl }) {
  if (!referencia.descricao && referencia.ficha.length === 0) return null
  return (
    <DsCard className="space-y-4">
      <h2 className="text-base font-semibold">Sobre o produto</h2>
      {referencia.descricao && <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ds-text-2)]">{referencia.descricao}</p>}
      {referencia.ficha.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Ficha técnica</h3>
          <dl className="grid overflow-hidden rounded-lg border border-[var(--ds-border)] text-sm sm:grid-cols-2">
            {referencia.ficha.map((f) => (
              <div key={`${f.nome}-${f.valor}`} className="flex gap-3 border-b border-[var(--ds-border)] px-3 py-2 odd:bg-[var(--ds-surface-2)] sm:[&:nth-last-child(-n+2)]:border-b-0">
                <dt className="w-2/5 shrink-0 text-[var(--ds-text-3)]">{f.nome}</dt>
                <dd className="font-medium">{f.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <p className="text-xs text-[var(--ds-text-3)]">
        Dados do catálogo do Mercado Livre
        {referencia.link_ml && <> · <a href={referencia.link_ml} target="_blank" rel="noopener noreferrer nofollow" className="underline">ver no Mercado Livre</a></>}
      </p>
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
  // ficha do Mercado Livre e loja das ofertas sem loja (pelo link) em paralelo; nenhum dos dois derruba a página
  const [referencia, comLoja] = await Promise.all([
    // a ficha não pode segurar a página: passou de 5 s, abre sem ela (a busca continua e fica guardada para a próxima)
    Promise.race([
      referenciaDoProduto(busca).catch((e: unknown) => { log.warn('produto', 'ficha do Mercado Livre falhou', { erro: e }); return null }),
      new Promise<null>((ok) => setTimeout(() => ok(null), 5000)),
    ]),
    preencherLojas(ofertas).catch(() => ofertas),
  ])
  const principais = comLoja.filter((o) => !ehComboOuAcessorio(o.produto, busca))
  const outras = comLoja.filter((o) => ehComboOuAcessorio(o.produto, busca))
  const resumo = resumirHistorico(principais)
  const titulo = referencia?.nome ?? produto?.nome_canonico ?? nomeDoProduto(nome, principais)

  return (
    <div className="space-y-6">
      <nav aria-label="Caminho" className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ds-text-3)]">
        <Link href="/" className="hover:text-[var(--ds-primary)]">Produtos</Link>
        {produto?.categoria && <><span>/</span><span>{produto.categoria}</span></>}
        <span>/</span>
        <span className="max-w-[240px] truncate font-medium text-[var(--ds-text-2)]">{busca}</span>
      </nav>

      <Cabecalho nome={nome} titulo={titulo} produto={produto} referencia={referencia} ofertas={principais} resumo={resumo} />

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

      {referencia && <SobreProduto referencia={referencia} />}
    </div>
  )
}
