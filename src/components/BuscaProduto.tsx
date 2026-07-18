'use client'

import { useState } from 'react'
import type { ProdutoCatalogo, Promocao } from '@/lib/types'

interface Props {
  onConfirmar: (produto: ProdutoCatalogo, anunciosOrfaos?: Promocao[]) => void
}

const inputClass =
  'bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#00c853] transition-colors w-full'
const botaoPrimario =
  'bg-[#00c853] hover:bg-[#00e060] text-black text-sm font-semibold rounded-lg px-4 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
const botaoSecundario =
  'border border-[#2a2a2a] hover:border-[#00c853] text-gray-400 hover:text-[#00c853] transition-colors text-sm font-semibold rounded-lg px-4 py-2'

const PRODUTO_VAZIO: ProdutoCatalogo = {
  id: null,
  nome_canonico: '',
  categoria: '',
  subcategoria: '',
  marca: '',
  linha: '',
  variante: '',
}

// Passo 1 — busca no catálogo local (SQLite via /api/catalogo), permite
// selecionar um produto existente, editá-lo ou criar um novo.
export function BuscaProduto({ onConfirmar }: Props) {
  const [termo, setTermo] = useState('')
  const [resultados, setResultados] = useState<ProdutoCatalogo[]>([])
  const [buscando, setBuscando] = useState(false)
  const [jaBuscou, setJaBuscou] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [formulario, setFormulario] = useState<ProdutoCatalogo | null>(null)
  const [anunciosOrfaos, setAnunciosOrfaos] = useState<Promocao[]>([])
  const [buscandoOrfaos, setBuscandoOrfaos] = useState(false)

  async function buscar() {
    if (!termo.trim()) return
    setBuscando(true)
    setErro(null)
    setAnunciosOrfaos([])
    try {
      const resposta = await fetch(`/api/catalogo?q=${encodeURIComponent(termo.trim())}`)
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.erro ?? 'Erro ao buscar produtos')
        setResultados([])
      } else {
        setResultados(dados.produtos ?? [])
        // Nenhum produto no catálogo: busca anúncios órfãos com esse termo,
        // pra já mostrar o que existe e vincular ao criar o produto novo
        if (!dados.produtos || dados.produtos.length === 0) {
          buscarAnunciosOrfaos(termo.trim())
        }
      }
    } catch {
      setErro('Não foi possível buscar produtos. A busca só funciona com o app rodando localmente.')
    } finally {
      setBuscando(false)
      setJaBuscou(true)
    }
  }

  async function buscarAnunciosOrfaos(termoBusca: string) {
    setBuscandoOrfaos(true)
    try {
      const resposta = await fetch(
        `/api/anuncios?q=${encodeURIComponent(termoBusca)}&sem_produto=true`
      )
      const dados = await resposta.json()
      setAnunciosOrfaos(resposta.ok ? dados.anuncios ?? [] : [])
    } catch {
      setAnunciosOrfaos([])
    } finally {
      setBuscandoOrfaos(false)
    }
  }

  function abrirNovoProduto() {
    setFormulario({ ...PRODUTO_VAZIO, nome_canonico: termo.trim() })
  }

  function abrirEdicao(produto: ProdutoCatalogo) {
    setFormulario({ ...produto })
  }

  function confirmarFormulario() {
    if (!formulario || !formulario.nome_canonico.trim()) return
    // Anúncios órfãos só fazem sentido pro fluxo de produto novo — se o
    // usuário abriu o formulário pra editar um produto já existente
    // (formulario.id definido), o Passo 2 busca pelo id_catalogo normalmente
    onConfirmar(formulario, formulario.id ? undefined : anunciosOrfaos)
  }

  function atualizarCampo(campo: keyof ProdutoCatalogo, valor: string) {
    if (!formulario) return
    setFormulario({ ...formulario, [campo]: valor })
  }

  // --- Formulário inline (criar novo produto ou editar o selecionado) ---
  if (formulario) {
    return (
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 space-y-4">
        <h2 className="font-semibold">{formulario.id ? 'Editar produto' : 'Criar novo produto'}</h2>

        <div>
          <label className="text-xs text-gray-400 mb-1 block">Nome canônico *</label>
          <input
            className={inputClass}
            value={formulario.nome_canonico}
            onChange={(e) => atualizarCampo('nome_canonico', e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Categoria</label>
            <input className={inputClass} value={formulario.categoria} onChange={(e) => atualizarCampo('categoria', e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Subcategoria</label>
            <input className={inputClass} value={formulario.subcategoria} onChange={(e) => atualizarCampo('subcategoria', e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Marca</label>
            <input className={inputClass} value={formulario.marca} onChange={(e) => atualizarCampo('marca', e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Linha</label>
            <input className={inputClass} value={formulario.linha} onChange={(e) => atualizarCampo('linha', e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">Variante</label>
            <input className={inputClass} value={formulario.variante} onChange={(e) => atualizarCampo('variante', e.target.value)} />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button className={botaoPrimario} onClick={confirmarFormulario} disabled={!formulario.nome_canonico.trim()}>
            Confirmar produto
          </button>
          <button className={botaoSecundario} onClick={() => setFormulario(null)}>
            Cancelar
          </button>
        </div>
      </div>
    )
  }

  // --- Busca + resultados ---
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          className={inputClass}
          placeholder="Buscar produto (ex.: Coca-Cola 350ml)"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && buscar()}
        />
        <button className={botaoPrimario} onClick={buscar} disabled={buscando || !termo.trim()}>
          {buscando ? 'Buscando...' : 'Buscar'}
        </button>
      </div>

      {erro && <p className="text-red-400 text-sm">{erro}</p>}

      {resultados.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {resultados.map((produto) => (
            <div key={produto.id} className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-4 space-y-2">
              <p className="font-semibold text-sm">{produto.nome_canonico}</p>
              <p className="text-xs text-gray-400">
                {produto.categoria || 'Sem categoria'}
                {produto.marca ? ` · ${produto.marca}` : ''}
              </p>
              <div className="flex gap-2 pt-1">
                <button className={botaoPrimario} onClick={() => onConfirmar(produto)}>
                  Selecionar
                </button>
                <button className={botaoSecundario} onClick={() => abrirEdicao(produto)}>
                  Editar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {jaBuscou && !buscando && resultados.length === 0 && !erro && (
        <div className="space-y-3">
          <p className="text-sm text-gray-400">Nenhum produto encontrado para &quot;{termo}&quot;.</p>

          {buscandoOrfaos && (
            <div className="h-16 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl animate-pulse" />
          )}

          {!buscandoOrfaos && anunciosOrfaos.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-[#00c853]">
                Encontramos {anunciosOrfaos.length} anúncio(s) com esse termo ainda sem produto
                vinculado. Crie o produto e eles serão vinculados automaticamente.
              </p>
              <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl divide-y divide-[#2a2a2a] max-h-64 overflow-y-auto">
                {anunciosOrfaos.map((anuncio) => (
                  <div key={anuncio.id} className="p-3 text-sm flex items-center justify-between gap-3">
                    <span className="truncate" title={anuncio.produto ?? ''}>
                      {anuncio.produto}
                    </span>
                    <span className="text-gray-400 whitespace-nowrap">
                      {anuncio.preco != null ? `R$${anuncio.preco.toFixed(2)}` : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <button className={botaoSecundario} onClick={abrirNovoProduto}>
        + Criar novo produto
      </button>
    </div>
  )
}
