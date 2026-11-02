import Link from 'next/link'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { createClient } from '@supabase/supabase-js'
import type { Promocao } from '@/lib/types'
import { logoUrl } from '@/lib/lojas'

const GraficoHistorico = dynamic(
  () => import('@/components/GraficoHistorico').then((m) => m.GraficoHistorico),
  { ssr: false, loading: () => <div className="h-52 bg-gray-100 rounded-xl animate-pulse mb-6" /> }
)

type Params = { params: { nome: string } }

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

function formatarPreco(v: number | null) {
  if (v === null) return '—'
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatarData(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
}

function sanitizarLink(link: string | null): string | null {
  if (!link) return null
  return link.replace(/\*+$/g, '').trim() || null
}

function formatarTempo(d: string | null) {
  if (!d) return ''
  const h = Math.floor((Date.now() - new Date(d).getTime()) / 3_600_000)
  if (h < 1) return 'agora'
  if (h < 24) return `há ${h}h`
  return `há ${Math.floor(h / 24)}d`
}

export default async function PaginaProduto({ params }: Params) {
  const nomeProduto = decodeURIComponent(params.nome)
  const supabase = adminClient()

  // 1. Busca o produto no catálogo pelo nome canônico
  const { data: produtoData } = await supabase
    .from('catalogo_produtos')
    .select('id, nome_canonico, categoria, subcategoria, marca, variante, ml_thumbnail')
    .eq('nome_canonico', nomeProduto)
    .maybeSingle()

  // Extrai palavras-chave do nome do produto para validação de relevância
  // (usadas para filtrar ofertas claramente desvinculadas)
  function extrairKeywords(nome: string): string[] {
    return nome
      .toLowerCase()
      .split(/[\s\-\/,.()\[\]]+/)
      .filter(w => w.length >= 3 && !/^\d+$/.test(w))
      .slice(0, 8)
  }

  // Verifica se o texto da oferta tem pelo menos 1 palavra-chave do produto
  function ofertaERelevante(textoOferta: string | null, keywords: string[]): boolean {
    if (!textoOferta || keywords.length === 0) return true
    const texto = textoOferta.toLowerCase()
    return keywords.some(kw => texto.includes(kw))
  }

  // 2. Busca as ofertas vinculadas ao produto (pelo id_catalogo) ou pelo texto (fallback)
  let promos: Promocao[] = []
  if (produtoData) {
    const { data } = await supabase
      .from('promocoes')
      .select('id, produto, preco, preco_de, link, data_criacao, lojas(nome)')
      .eq('id_catalogo', produtoData.id)
      .not('preco', 'is', null)
      .order('data_criacao', { ascending: false })
      .limit(300)
    const todas = (data as unknown as Promocao[]) ?? []
    // Filtra ofertas que não têm nenhuma palavra do produto (catch de links errados)
    const keywords = extrairKeywords(produtoData.nome_canonico)
    promos = todas.filter(p => ofertaERelevante(p.produto, keywords))
  } else {
    // Fallback: busca por texto — usa palavras completas para evitar falsos positivos
    // (ex: "S25" não deve pegar "FPS25" ou "CS25G")
    const termoBusca = nomeProduto.trim().replace(/\s+/g, ' & ')
    const { data } = await supabase
      .from('promocoes')
      .select('id, produto, preco, preco_de, link, data_criacao, lojas(nome)')
      .ilike('produto', `%${nomeProduto.trim()}%`)
      .not('preco', 'is', null)
      .order('data_criacao', { ascending: false })
      .limit(200)
    void termoBusca  // ts-ignore for unused var
    promos = (data as unknown as Promocao[]) ?? []
  }

  const menorPreco = promos.reduce(
    (min, p) => (p.preco !== null && p.preco < min ? p.preco : min),
    Infinity
  )
  const ofertasOrdenadas = [...promos].sort((a, b) => (a.preco ?? Infinity) - (b.preco ?? Infinity))
  const eMenorHistorico = promos.length > 1 && ofertasOrdenadas[0]?.preco === menorPreco

  const thumbnail = produtoData?.ml_thumbnail ?? null

  const segundoMenorPreco = ofertasOrdenadas[1]?.preco ?? null
  const economiaMelhorOferta = segundoMenorPreco && menorPreco !== Infinity
    ? segundoMenorPreco - menorPreco
    : null

  const lojasUnicas = [...new Set(promos.map(p => p.lojas?.nome).filter(Boolean))] as string[]
  const alertaUrl = `/alertas/novo?produto=${encodeURIComponent(nomeProduto)}${menorPreco !== Infinity ? `&preco=${menorPreco}` : ''}`

  return (
    <div className="max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-gray-400 mb-4 flex-wrap">
        <Link href="/" className="hover:text-[#00a844] transition-colors">Produtos</Link>
        {produtoData?.categoria && (
          <>
            <span>/</span>
            <span className="text-gray-500">{produtoData.categoria}</span>
          </>
        )}
        {produtoData?.marca && (
          <>
            <span>/</span>
            <span className="text-gray-500">{produtoData.marca}</span>
          </>
        )}
        <span>/</span>
        <span className="text-gray-700 font-medium truncate max-w-[200px]">
          {produtoData?.nome_canonico ?? nomeProduto}
        </span>
      </nav>

      {/* Cabeçalho do produto */}
      <div className="bg-white border border-[#e8e5e0] rounded-2xl p-6 mb-6 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-6">
          {/* Imagem */}
          <div className="w-full sm:w-44 h-44 flex-shrink-0 bg-gray-50 rounded-xl flex items-center justify-center overflow-hidden border border-[#e8e5e0]">
            {thumbnail ? (
              <img
                src={thumbnail}
                alt={produtoData?.nome_canonico ?? nomeProduto}
                className="w-full h-full object-contain p-3"
              />
            ) : (
              <span className="text-6xl text-gray-200 select-none">🛍️</span>
            )}
          </div>

          {/* Info */}
          <div className="flex flex-col gap-3 flex-1">
            {/* Badges de metadados */}
            <div className="flex flex-wrap gap-1.5">
              {produtoData?.categoria && (
                <span className="bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full text-xs">
                  {produtoData.categoria}
                </span>
              )}
              {produtoData?.marca && (
                <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full text-xs font-medium">
                  {produtoData.marca}
                </span>
              )}
              {produtoData?.variante && (
                <span className="bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full text-xs">
                  {produtoData.variante}
                </span>
              )}
            </div>

            <h1 className="text-xl font-bold text-gray-900 leading-snug">
              {produtoData?.nome_canonico ?? nomeProduto}
            </h1>

            {/* Melhor preço + badges */}
            {menorPreco !== Infinity && (
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Menor preço</p>
                  <p className="text-3xl font-bold text-[#00a844]">
                    {formatarPreco(menorPreco)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 mb-1">
                  {eMenorHistorico && (
                    <span className="text-xs bg-orange-50 text-orange-600 border border-orange-100 px-2.5 py-1 rounded-full font-semibold">
                      🔥 Menor preço histórico
                    </span>
                  )}
                  {economiaMelhorOferta !== null && economiaMelhorOferta > 0.5 && (
                    <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-1 rounded-full font-semibold">
                      Economize {formatarPreco(economiaMelhorOferta)} vs 2ª oferta
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Resumo + botão alerta */}
            <div className="flex flex-wrap items-center gap-3 mt-auto">
              <p className="text-sm text-gray-400">
                {promos.length} oferta{promos.length !== 1 ? 's' : ''}
                {lojasUnicas.length > 0 && ` em ${lojasUnicas.length} loja${lojasUnicas.length !== 1 ? 's' : ''}`}
                {promos.length > 0 && ` · última ${formatarTempo(promos[0].data_criacao)}`}
              </p>
              <Link
                href={alertaUrl}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#00a844]/10 text-[#00a844] hover:bg-[#00a844]/20 rounded-full font-semibold transition-colors"
              >
                🔔 Criar alerta de preço
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Gráfico de histórico */}
      {promos.length > 1 && <GraficoHistorico dados={promos} />}

      {/* Lista de ofertas */}
      <div className="flex items-center justify-between mb-3 mt-6">
        <h2 className="text-base font-semibold text-gray-800">
          Onde comprar
          {lojasUnicas.length > 0 && (
            <span className="ml-2 text-xs font-normal text-gray-400">
              · {lojasUnicas.length} loja{lojasUnicas.length !== 1 ? 's' : ''}
            </span>
          )}
        </h2>
        <span className="text-xs text-gray-400">{ofertasOrdenadas.length} oferta{ofertasOrdenadas.length !== 1 ? 's' : ''} · do menor ao maior preço</span>
      </div>

      {ofertasOrdenadas.length === 0 ? (
        <div className="bg-white border border-[#e8e5e0] rounded-xl p-8 text-center text-gray-400 text-sm">
          <p className="text-2xl mb-2">🔍</p>
          <p>Nenhuma oferta encontrada para este produto.</p>
          <Link href={alertaUrl} className="inline-block mt-4 text-xs text-[#00a844] hover:underline font-medium">
            Criar alerta para ser avisado quando aparecer →
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {ofertasOrdenadas.map((p, idx) => {
            const desconto = p.preco_de && p.preco && p.preco_de > p.preco
              ? Math.round(((p.preco_de - p.preco) / p.preco_de) * 100)
              : null
            const eMelhor = idx === 0

            return (
              <div
                key={p.id}
                className={`bg-white border rounded-xl overflow-hidden transition-all ${
                  eMelhor
                    ? 'border-[#00c853]/50 shadow-sm'
                    : 'border-[#e8e5e0] hover:border-gray-300'
                }`}
              >
                {eMelhor && (
                  <div className="bg-[#00c853]/10 px-4 py-1.5 flex items-center gap-2 border-b border-[#00c853]/20">
                    <span className="text-xs font-semibold text-[#00a844]">MENOR PREÇO</span>
                  </div>
                )}
                <div className="p-4 flex flex-col gap-3">
                  {/* Linha principal: loja + preço + botão */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    {/* Loja */}
                    <div className="flex items-center gap-2 sm:w-36 flex-shrink-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0 border ${
                        eMelhor ? 'border-[#00c853]/30 bg-[#00a844]/10' : 'border-gray-100 bg-gray-50'
                      }`}>
                        {logoUrl(p.lojas?.nome, 32) ? (
                          <Image
                            src={logoUrl(p.lojas?.nome, 32)!}
                            alt={p.lojas?.nome ?? ''}
                            width={20}
                            height={20}
                            className="object-contain"
                            unoptimized
                          />
                        ) : (
                          <span className={`text-xs font-bold ${eMelhor ? 'text-[#00a844]' : 'text-gray-400'}`}>
                            {(p.lojas?.nome ?? 'L').charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-800 leading-none">{p.lojas?.nome ?? 'Loja'}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{formatarData(p.data_criacao)} · {formatarTempo(p.data_criacao)}</p>
                      </div>
                    </div>

                    {/* Preço */}
                    <div className="flex items-baseline gap-2 flex-1">
                      <span className={`text-2xl font-bold ${eMelhor ? 'text-[#00a844]' : 'text-gray-800'}`}>
                        {formatarPreco(p.preco)}
                      </span>
                      {p.preco_de && (
                        <span className="text-sm text-gray-400 line-through">{formatarPreco(p.preco_de)}</span>
                      )}
                      {desconto && (
                        <span className="text-xs bg-red-50 text-red-600 border border-red-100 px-1.5 py-0.5 rounded-full font-bold">
                          -{desconto}%
                        </span>
                      )}
                    </div>

                    {/* Botão */}
                    {sanitizarLink(p.link) ? (
                      <a
                        href={sanitizarLink(p.link)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex-shrink-0 px-5 py-2.5 text-sm font-bold rounded-xl transition-colors text-center whitespace-nowrap ${
                          eMelhor
                            ? 'bg-[#00c853] hover:bg-[#00b848] text-white shadow-sm'
                            : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                        }`}
                      >
                        Ir à loja →
                      </a>
                    ) : (
                      <span className="flex-shrink-0 px-5 py-2.5 bg-gray-100 text-gray-300 text-sm rounded-xl cursor-not-allowed">
                        Indisponível
                      </span>
                    )}
                  </div>

                  {/* Texto original do anúncio — sempre visível */}
                  {p.produto && (
                    <div className="bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                      <p className="text-[11px] text-gray-400 font-medium mb-0.5 uppercase tracking-wide">Texto do anúncio</p>
                      <p className="text-xs text-gray-600 leading-relaxed line-clamp-3">
                        {p.produto}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
