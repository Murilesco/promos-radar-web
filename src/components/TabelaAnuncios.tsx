'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Promocao } from '@/lib/types'

interface Props {
  produtoId: number | null
  // Anúncios "órfãos" (sem id_catalogo) encontrados no Passo 1 quando a
  // busca no catálogo não achou nada — usados no lugar da busca por
  // id_catalogo quando o produto é novo (produtoId ainda é null)
  anunciosPreCarregados?: Promocao[]
  onConfirmar: (dados: { anuncios: Promocao[]; idsDesmarcados: number[] }) => void
  onVoltar: () => void
}

const ITENS_POR_PAGINA = 50

const botaoPrimario =
  'bg-[#00c853] hover:bg-[#00e060] text-black text-sm font-semibold rounded-lg px-4 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
const botaoSecundario =
  'border border-[#2a2a2a] hover:border-[#00c853] text-gray-400 hover:text-[#00c853] transition-colors text-sm font-semibold rounded-lg px-4 py-2'

function formatarAnoMes(dataCriacao: string | null) {
  if (!dataCriacao) return { ano: '—', mes: '—' }
  const data = new Date(dataCriacao)
  return {
    ano: data.getFullYear(),
    mes: data.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
  }
}

// Passo 2 — mostra os anúncios vinculados ao produto (produto existente, via
// Supabase) ou os anúncios órfãos pré-carregados do Passo 1 (produto novo),
// e deixa o usuário desmarcar os que não pertencem antes de salvar.
export function TabelaAnuncios({ produtoId, anunciosPreCarregados, onConfirmar, onVoltar }: Props) {
  const [anuncios, setAnuncios] = useState<Promocao[]>([])
  const [lojas, setLojas] = useState<Record<number, string>>({})
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set())
  const [carregando, setCarregando] = useState(true)
  const [pagina, setPagina] = useState(1)

  useEffect(() => {
    const supabase = createClient()
    let ativo = true

    async function carregar() {
      setCarregando(true)

      // Produto existente: busca os anúncios já vinculados a ele
      if (produtoId != null) {
        const [{ data: promos }, { data: lojasData }] = await Promise.all([
          supabase
            .from('promocoes')
            .select('id, produto, preco, data_criacao, loja_id, link')
            .eq('id_catalogo', produtoId)
            .order('data_criacao', { ascending: false }),
          supabase.from('lojas').select('id, nome'),
        ])

        if (!ativo) return
        const listaPromos = (promos ?? []) as Promocao[]
        setAnuncios(listaPromos)
        setSelecionados(new Set(listaPromos.map((p) => p.id)))
        setLojas(Object.fromEntries((lojasData ?? []).map((l: { id: number; nome: string }) => [l.id, l.nome])))
        setCarregando(false)
        return
      }

      // Produto novo com anúncios órfãos encontrados no Passo 1: usa a lista
      // já carregada, só precisa buscar os nomes das lojas pra exibir
      if (anunciosPreCarregados && anunciosPreCarregados.length > 0) {
        const { data: lojasData } = await supabase.from('lojas').select('id, nome')

        if (!ativo) return
        setAnuncios(anunciosPreCarregados)
        setSelecionados(new Set(anunciosPreCarregados.map((p) => p.id)))
        setLojas(Object.fromEntries((lojasData ?? []).map((l: { id: number; nome: string }) => [l.id, l.nome])))
        setCarregando(false)
        return
      }

      // Produto novo, sem anúncios órfãos encontrados
      setAnuncios([])
      setSelecionados(new Set())
      setCarregando(false)
    }

    carregar()
    return () => {
      ativo = false
    }
  }, [produtoId, anunciosPreCarregados])

  function alternarSelecao(id: number) {
    setSelecionados((atual) => {
      const novo = new Set(atual)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  function confirmar() {
    const idsDesmarcados = anuncios.filter((a) => !selecionados.has(a.id)).map((a) => a.id)
    onConfirmar({ anuncios, idsDesmarcados })
  }

  if (carregando) {
    return <div className="h-40 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl animate-pulse" />
  }

  // Produto novo com anúncios pré-carregados: os marcados serão VINCULADOS
  // ao criar o produto (sentido invertido do fluxo normal, onde os
  // desmarcados são DESVINCULADOS de um produto já existente)
  const eProdutoNovo = produtoId == null

  const totalPaginas = Math.max(1, Math.ceil(anuncios.length / ITENS_POR_PAGINA))
  const anunciosPagina = anuncios.slice((pagina - 1) * ITENS_POR_PAGINA, pagina * ITENS_POR_PAGINA)

  return (
    <div className="space-y-4">
      {anuncios.length === 0 ? (
        <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 text-center text-gray-400 text-sm">
          {eProdutoNovo
            ? 'Nenhum anúncio vinculado ainda — novos anúncios serão vinculados automaticamente conforme chegarem.'
            : 'Nenhum anúncio vinculado a este produto ainda.'}
        </div>
      ) : (
        <>
          {eProdutoNovo && (
            <div className="bg-[#00c853]/10 border border-[#00c853]/30 rounded-xl p-3 text-sm text-[#00c853]">
              Estes anúncios ainda não têm produto vinculado — os marcados abaixo serão vinculados ao
              produto ao salvar.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-gray-400">
              {selecionados.size} de {anuncios.length} anúncio(s) selecionado(s)
            </p>
            <div className="flex gap-2">
              <button className={botaoSecundario} onClick={() => setSelecionados(new Set(anuncios.map((a) => a.id)))}>
                Selecionar todos
              </button>
              <button className={botaoSecundario} onClick={() => setSelecionados(new Set())}>
                Desmarcar todos
              </button>
            </div>
          </div>

          <div className="overflow-x-auto bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2a2a2a] text-left text-gray-400">
                  <th className="p-3 w-10"></th>
                  <th className="p-3">Ano</th>
                  <th className="p-3">Mês</th>
                  <th className="p-3">Anúncio</th>
                  <th className="p-3">Preço</th>
                  <th className="p-3">Loja</th>
                  <th className="p-3">Link</th>
                </tr>
              </thead>
              <tbody>
                {anunciosPagina.map((anuncio) => {
                  const { ano, mes } = formatarAnoMes(anuncio.data_criacao)
                  return (
                    <tr key={anuncio.id} className="border-b border-[#2a2a2a] last:border-0">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selecionados.has(anuncio.id)}
                          onChange={() => alternarSelecao(anuncio.id)}
                          className="accent-[#00c853]"
                        />
                      </td>
                      <td className="p-3">{ano}</td>
                      <td className="p-3 capitalize">{mes}</td>
                      <td className="p-3 max-w-xs truncate" title={anuncio.produto ?? ''}>
                        {anuncio.produto}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {anuncio.preco != null ? `R$${anuncio.preco.toFixed(2)}` : '—'}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {anuncio.loja_id ? lojas[anuncio.loja_id] ?? '—' : '—'}
                      </td>
                      <td className="p-3">
                        {anuncio.link && (
                          <a
                            href={anuncio.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#00c853] hover:underline"
                          >
                            Ver
                          </a>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {totalPaginas > 1 && (
            <div className="flex items-center justify-center gap-3 text-sm text-gray-400">
              <button className={botaoSecundario} disabled={pagina === 1} onClick={() => setPagina((p) => p - 1)}>
                Anterior
              </button>
              <span>
                Página {pagina} de {totalPaginas}
              </span>
              <button
                className={botaoSecundario}
                disabled={pagina === totalPaginas}
                onClick={() => setPagina((p) => p + 1)}
              >
                Próxima
              </button>
            </div>
          )}
        </>
      )}

      <div className="flex gap-3">
        <button className={botaoSecundario} onClick={onVoltar}>
          Voltar
        </button>
        <button className={botaoPrimario} onClick={confirmar}>
          Confirmar e continuar
        </button>
      </div>
    </div>
  )
}
