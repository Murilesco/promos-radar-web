'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Categoria, FiltrosBusca, Loja, Promocao } from '@/lib/types'
import { CardPromocao } from '@/components/CardPromocao'
import { FiltrosBuscaComp } from '@/components/FiltrosBusca'
import { createClient } from '@/lib/supabase/client'

const PAGINA_SIZE = 24

// Anúncios mal parseados (sem produto real) — texto vazio/curto demais ou
// contendo só ruído de divulgação do grupo do Telegram.
const PRODUTO_MIN_CARACTERES = 10
// Padrão ILIKE só com "_" (curinga de 1 caractere): exige pelo menos
// PRODUTO_MIN_CARACTERES caracteres, já que Postgrest não expõe length().
const PADRAO_COMPRIMENTO_MINIMO = '_'.repeat(PRODUTO_MIN_CARACTERES) + '%'
const TERMOS_PRODUTO_INVALIDO = ['reduza.com', 'telegram', 't.me/', 'http', 'cupom', 'frete']

const filtrosIniciais: FiltrosBusca = {
  busca: '',
  categoriaId: '',
  lojaId: '',
  ordem: 'recente',
}

export default function Home() {
  const supabase = useMemo(() => createClient(), [])
  const [promocoes, setPromocoes] = useState<Promocao[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [lojas, setLojas] = useState<Loja[]>([])
  const [filtros, setFiltros] = useState<FiltrosBusca>(filtrosIniciais)
  const [carregando, setCarregando] = useState(true)
  const [carregandoMais, setCarregandoMais] = useState(false)
  const [temMais, setTemMais] = useState(true)
  const offset = useRef(0)
  const sentinelRef = useRef<HTMLDivElement>(null)

  // Carrega listas de filtros (pequenas, carrega uma vez)
  useEffect(() => {
    Promise.all([
      supabase.from('categorias').select('id, nome').order('nome'),
      supabase.from('lojas').select('id, nome').order('nome'),
    ]).then(([{ data: cats }, { data: ljs }]) => {
      setCategorias((cats as Categoria[]) ?? [])
      setLojas((ljs as Loja[]) ?? [])
    })
  }, [supabase])

  // Monta a query aplicando filtros ativos
  const montarQuery = useCallback(
    (off: number) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q: any = supabase
        .from('promocoes')
        .select(
          'id, produto, preco, preco_de, link, loja_id, categoria_id, id_catalogo, data_criacao, variante, lojas(nome), categorias(nome)'
        )
        .not('preco', 'is', null)
        .not('produto', 'is', null)
        .ilike('produto', PADRAO_COMPRIMENTO_MINIMO)
        .range(off, off + PAGINA_SIZE - 1)

      for (const termo of TERMOS_PRODUTO_INVALIDO) {
        q = q.not('produto', 'ilike', `%${termo}%`)
      }

      // Prioriza anúncios já vinculados a um produto do catálogo
      q = q.order('id_catalogo', { ascending: true })

      if (filtros.busca.trim()) {
        q = q.ilike('produto', `%${filtros.busca.trim()}%`)
      }
      if (filtros.categoriaId) {
        q = q.eq('categoria_id', Number(filtros.categoriaId))
      }
      if (filtros.lojaId) {
        q = q.eq('loja_id', Number(filtros.lojaId))
      }

      if (filtros.ordem === 'recente') {
        q = q.order('data_criacao', { ascending: false })
      } else if (filtros.ordem === 'menor_preco') {
        q = q.order('preco', { ascending: true })
      } else {
        // Maior desconto: proxy via preco_de alto e preco baixo
        q = q
          .not('preco_de', 'is', null)
          .order('preco_de', { ascending: false })
          .order('preco', { ascending: true })
      }

      return q
    },
    [supabase, filtros]
  )

  // Busca o nome_canonico em catalogo_produtos pros itens com id_catalogo —
  // sem embed via FK (mesmo padrão usado em /api/anuncios/agrupados) pra
  // não depender de relacionamento configurado no PostgREST.
  const anexarNomeCanonico = useCallback(
    async (lista: Promocao[]): Promise<Promocao[]> => {
      const idsCatalogo = Array.from(
        new Set(lista.map((p) => p.id_catalogo).filter((id): id is number => id != null))
      )
      if (idsCatalogo.length === 0) return lista

      const { data: produtos } = await supabase
        .from('catalogo_produtos')
        .select('id, nome_canonico')
        .in('id', idsCatalogo)

      const mapa = Object.fromEntries(
        ((produtos as { id: number; nome_canonico: string }[]) ?? []).map((p) => [p.id, p.nome_canonico])
      )

      return lista.map((p) => ({
        ...p,
        nome_canonico: p.id_catalogo != null ? mapa[p.id_catalogo] ?? null : null,
      }))
    },
    [supabase]
  )

  // Recarrega do zero quando filtros mudam
  useEffect(() => {
    setCarregando(true)
    setTemMais(true)
    offset.current = 0

    montarQuery(0).then(async ({ data }: { data: unknown }) => {
      const lista = (data as unknown as Promocao[]) ?? []
      const listaComNome = await anexarNomeCanonico(lista)
      setPromocoes(listaComNome)
      setTemMais(lista.length === PAGINA_SIZE)
      offset.current = lista.length
      setCarregando(false)
    })
  }, [montarQuery, anexarNomeCanonico])

  // Carrega próxima página (infinite scroll)
  const carregarMais = useCallback(async () => {
    if (carregandoMais || !temMais) return
    setCarregandoMais(true)
    const { data } = await montarQuery(offset.current)
    const lista = (data as unknown as Promocao[]) ?? []
    const listaComNome = await anexarNomeCanonico(lista)
    setCarregandoMais(false)
    if (lista.length === 0) { setTemMais(false); return }
    setPromocoes((prev) => [...prev, ...listaComNome])
    setTemMais(lista.length === PAGINA_SIZE)
    offset.current += lista.length
  }, [carregandoMais, temMais, montarQuery, anexarNomeCanonico])

  // IntersectionObserver dispara carregarMais quando sentinel entra na tela
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) carregarMais() },
      { threshold: 0.1 }
    )
    const el = sentinelRef.current
    if (el) obs.observe(el)
    return () => obs.disconnect()
  }, [carregarMais])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1">
          <span className="text-[#00c853]">📡</span> Promoções ao vivo
        </h1>
        <p className="text-sm text-gray-500">
          Capturadas automaticamente de grupos do Telegram
        </p>
      </div>

      <FiltrosBuscaComp
        categorias={categorias}
        lojas={lojas}
        filtros={filtros}
        onChange={setFiltros}
      />

      {carregando ? (
        // Skeleton loading
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-4 h-52 animate-pulse"
            />
          ))}
        </div>
      ) : promocoes.length === 0 ? (
        <div className="text-center py-20 text-gray-500">
          Nenhuma promoção encontrada para esses filtros.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {promocoes.map((p) => (
              <CardPromocao key={p.id} promo={p} />
            ))}
          </div>

          {/* Sentinel de infinite scroll */}
          <div ref={sentinelRef} className="h-16 flex items-center justify-center mt-4">
            {carregandoMais && (
              <span className="text-sm text-gray-500">Carregando mais...</span>
            )}
            {!temMais && promocoes.length > 0 && (
              <span className="text-sm text-gray-600">— fim dos resultados —</span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
