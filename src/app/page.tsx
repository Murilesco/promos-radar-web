'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { FiltrosProdutos, ProdutoComOfertas } from '@/lib/types'
import { CardProduto } from '@/components/CardProduto'
import { CardProdutoLista } from '@/components/CardProdutoLista'
import { FiltrosProdutosComp } from '@/components/FiltrosProdutos'

const PAGINA_SIZE = 24

const filtrosIniciais: FiltrosProdutos = {
  busca: '',
  ordem: 'recente',
}

type Visualizacao = 'grade-grande' | 'grade-pequena' | 'lista'

async function buscarProdutos(filtros: FiltrosProdutos, offset: number): Promise<ProdutoComOfertas[]> {
  const params = new URLSearchParams({
    ordem: filtros.ordem,
    offset: String(offset),
  })
  if (filtros.busca.trim()) params.set('busca', filtros.busca.trim())

  const res = await fetch(`/api/produtos?${params}`)
  if (!res.ok) return []
  return res.json()
}

function IconGradeGrande() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="1" y="1" width="6" height="6" rx="1.5" fill="currentColor"/>
      <rect x="11" y="1" width="6" height="6" rx="1.5" fill="currentColor"/>
      <rect x="1" y="11" width="6" height="6" rx="1.5" fill="currentColor"/>
      <rect x="11" y="11" width="6" height="6" rx="1.5" fill="currentColor"/>
    </svg>
  )
}

function IconGradePequena() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="1" y="1" width="3.5" height="3.5" rx="1" fill="currentColor"/>
      <rect x="7.25" y="1" width="3.5" height="3.5" rx="1" fill="currentColor"/>
      <rect x="13.5" y="1" width="3.5" height="3.5" rx="1" fill="currentColor"/>
      <rect x="1" y="7.25" width="3.5" height="3.5" rx="1" fill="currentColor"/>
      <rect x="7.25" y="7.25" width="3.5" height="3.5" rx="1" fill="currentColor"/>
      <rect x="13.5" y="7.25" width="3.5" height="3.5" rx="1" fill="currentColor"/>
      <rect x="1" y="13.5" width="3.5" height="3.5" rx="1" fill="currentColor"/>
      <rect x="7.25" y="13.5" width="3.5" height="3.5" rx="1" fill="currentColor"/>
      <rect x="13.5" y="13.5" width="3.5" height="3.5" rx="1" fill="currentColor"/>
    </svg>
  )
}

function IconLista() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="1" y="2" width="16" height="3" rx="1.5" fill="currentColor"/>
      <rect x="1" y="7.5" width="16" height="3" rx="1.5" fill="currentColor"/>
      <rect x="1" y="13" width="16" height="3" rx="1.5" fill="currentColor"/>
    </svg>
  )
}

export default function Home() {
  const [produtos, setProdutos] = useState<ProdutoComOfertas[]>([])
  const [filtros, setFiltros] = useState<FiltrosProdutos>(filtrosIniciais)
  const [visualizacao, setVisualizacao] = useState<Visualizacao>('grade-grande')
  const [carregando, setCarregando] = useState(true)
  const [carregandoMais, setCarregandoMais] = useState(false)
  const [temMais, setTemMais] = useState(true)
  const offset = useRef(0)
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setCarregando(true)
    setTemMais(true)
    offset.current = 0

    buscarProdutos(filtros, 0).then((lista) => {
      setProdutos(lista)
      setTemMais(lista.length === PAGINA_SIZE)
      offset.current = lista.length
      setCarregando(false)
    })
  }, [filtros])

  const carregarMais = useCallback(async () => {
    if (carregandoMais || !temMais) return
    setCarregandoMais(true)
    const lista = await buscarProdutos(filtros, offset.current)
    setCarregandoMais(false)
    if (lista.length === 0) { setTemMais(false); return }
    setProdutos((prev) => [...prev, ...lista])
    setTemMais(lista.length === PAGINA_SIZE)
    offset.current += lista.length
  }, [carregandoMais, temMais, filtros])

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) carregarMais() },
      { threshold: 0.1 }
    )
    const el = sentinelRef.current
    if (el) obs.observe(el)
    return () => obs.disconnect()
  }, [carregarMais])

  const gridClass =
    visualizacao === 'grade-grande'
      ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4'
      : visualizacao === 'grade-pequena'
      ? 'grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-2'
      : 'flex flex-col gap-2'

  const skeletonCount = visualizacao === 'grade-pequena' ? 18 : visualizacao === 'lista' ? 8 : 10

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1 text-gray-900">
          Encontre o menor preço
        </h1>
        <p className="text-sm text-gray-500">
          Pesquise um produto e compare ofertas de várias lojas
        </p>
      </div>

      <FiltrosProdutosComp filtros={filtros} onChange={setFiltros} />

      {/* Barra de controle: resultado count + toggle de visualização */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs text-gray-400">
          {carregando ? '' : `${produtos.length}${temMais ? '+' : ''} produtos`}
        </span>
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
          {([
            ['grade-grande', <IconGradeGrande key="gg" />, 'Grade'],
            ['grade-pequena', <IconGradePequena key="gp" />, 'Compacto'],
            ['lista', <IconLista key="l" />, 'Lista'],
          ] as [Visualizacao, React.ReactNode, string][]).map(([modo, icone, label]) => (
            <button
              key={modo}
              title={label}
              onClick={() => setVisualizacao(modo)}
              className={`p-1.5 rounded-md transition-colors ${
                visualizacao === modo
                  ? 'bg-white text-[#00a844] shadow-sm'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              {icone}
            </button>
          ))}
        </div>
      </div>

      {carregando ? (
        <div className={gridClass}>
          {Array.from({ length: skeletonCount }).map((_, i) =>
            visualizacao === 'lista' ? (
              <div key={i} className="bg-white border border-[#e8e5e0] rounded-xl p-3 flex gap-3 animate-pulse">
                <div className="w-14 h-14 bg-gray-100 rounded-lg flex-shrink-0" />
                <div className="flex-1 flex flex-col gap-2 justify-center">
                  <div className="h-3 bg-gray-100 rounded w-1/3" />
                  <div className="h-4 bg-gray-100 rounded w-full" />
                </div>
                <div className="flex-shrink-0 w-20 flex flex-col gap-2 items-end justify-center">
                  <div className="h-4 bg-gray-100 rounded w-16" />
                  <div className="h-3 bg-gray-100 rounded w-12" />
                </div>
              </div>
            ) : (
              <div key={i} className="bg-white border border-[#e8e5e0] rounded-xl overflow-hidden animate-pulse">
                <div className={`w-full ${visualizacao === 'grade-pequena' ? 'aspect-square' : 'aspect-square'} bg-gray-100`} />
                <div className="p-3 flex flex-col gap-2">
                  <div className="h-3 bg-gray-100 rounded w-1/2" />
                  <div className="h-4 bg-gray-100 rounded w-full" />
                  <div className="h-6 bg-gray-100 rounded w-1/3" />
                </div>
              </div>
            )
          )}
        </div>
      ) : produtos.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          {filtros.busca
            ? `Nenhum produto encontrado para "${filtros.busca}".`
            : 'Nenhum produto disponível no momento.'}
        </div>
      ) : (
        <>
          <div className={gridClass}>
            {produtos.map((p) =>
              visualizacao === 'lista' ? (
                <CardProdutoLista key={p.id} produto={p} />
              ) : (
                <CardProduto key={p.id} produto={p} compacto={visualizacao === 'grade-pequena'} />
              )
            )}
          </div>

          <div ref={sentinelRef} className="h-16 flex items-center justify-center mt-4">
            {carregandoMais && (
              <span className="text-sm text-gray-400">Carregando mais...</span>
            )}
            {!temMais && produtos.length > 0 && (
              <span className="text-sm text-gray-400">— fim dos resultados —</span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
