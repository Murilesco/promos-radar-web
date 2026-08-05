'use client'

import { useEffect, useState } from 'react'
import { useUser } from '@/hooks/useUser'
import { createClient } from '@/lib/supabase/client'
import type { GrupoAnuncios, ProdutoCatalogo } from '@/lib/types'

const inputClass =
  'bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#00c853] transition-colors w-full'
const botaoPrimario =
  'bg-[#00c853] hover:bg-[#00e060] text-black text-sm font-semibold rounded-lg px-4 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
const botaoSecundario =
  'border border-[#2a2a2a] hover:border-[#00c853] text-gray-400 hover:text-[#00c853] transition-colors text-sm font-semibold rounded-lg px-4 py-2'

const MIN_CARACTERES_BUSCA_VINCULAR = 3
const DEBOUNCE_BUSCA_VINCULAR_MS = 300

// Servidor local (tools/api_local.py, ver G:\Meu Drive\VS Code\promos-radar)
// — só responde quando rodando na mesma máquina que o navegador.
const API_LOCAL_URL = 'http://localhost:5001'

const PRODUTO_VAZIO: ProdutoCatalogo = {
  id: null,
  nome_canonico: '',
  categoria: '',
  subcategoria: '',
  marca: '',
  linha: '',
  variante: '',
}

function chaveGrupo(grupo: GrupoAnuncios): string {
  return grupo.produto ? String(grupo.produto.id) : 'sem_produto'
}

function formatarAnoMes(dataCriacao: string | null) {
  if (!dataCriacao) return { ano: '—', mes: '—' }
  const data = new Date(dataCriacao)
  return {
    ano: data.getFullYear(),
    mes: data.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
  }
}

// Tela de curadoria geral de anúncios — busca por termo, agrupa por produto
// vinculado e permite vincular/desvincular/criar produto/criar alerta a
// partir de uma seleção de anúncios de qualquer grupo.
export function CuradoriaAnuncios() {
  const { user } = useUser()

  const [termo, setTermo] = useState('')
  const [termoAtivo, setTermoAtivo] = useState('')
  const [grupos, setGrupos] = useState<GrupoAnuncios[]>([])
  const [buscando, setBuscando] = useState(false)
  const [jaBuscou, setJaBuscou] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const [expandido, setExpandido] = useState<Record<string, boolean>>({})
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set())

  const [processando, setProcessando] = useState(false)
  const [erroAcao, setErroAcao] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)

  const [modalVincularAberto, setModalVincularAberto] = useState(false)
  const [termoVincular, setTermoVincular] = useState('')
  const [resultadosVincular, setResultadosVincular] = useState<ProdutoCatalogo[]>([])
  const [buscandoVincular, setBuscandoVincular] = useState(false)

  const [formularioNovoProduto, setFormularioNovoProduto] = useState<ProdutoCatalogo | null>(null)
  const [produtoEditando, setProdutoEditando] = useState<ProdutoCatalogo | null>(null)
  const [carregandoEdicao, setCarregandoEdicao] = useState(false)

  const [organizando, setOrganizando] = useState(false)

  function avisar(texto: string) {
    setMensagem(texto)
    setTimeout(() => setMensagem(null), 4000)
  }

  async function executarBusca(termoBusca: string) {
    if (!termoBusca.trim()) return
    setBuscando(true)
    setErro(null)
    try {
      const resposta = await fetch(`/api/anuncios/agrupados?q=${encodeURIComponent(termoBusca.trim())}`)
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.erro ?? 'Erro ao buscar anúncios')
        setGrupos([])
        return
      }

      const novosGrupos: GrupoAnuncios[] = dados.grupos ?? []
      setGrupos(novosGrupos)
      setTermoAtivo(termoBusca.trim())
      setSelecionados(new Set())

      // Collapsed por padrão, exceto "sem produto vinculado" que abre
      const novoExpandido: Record<string, boolean> = {}
      for (const grupo of novosGrupos) {
        novoExpandido[chaveGrupo(grupo)] = grupo.produto == null
      }
      setExpandido(novoExpandido)
    } catch {
      setErro('Não foi possível buscar anúncios.')
      setGrupos([])
    } finally {
      setBuscando(false)
      setJaBuscou(true)
    }
  }

  function buscar() {
    executarBusca(termo)
  }

  // Roda os agentes de matching (exato + similaridade) e depois o agente de
  // deduplicação, ambos só para o termo já buscado, via o servidor local
  // (tools/api_local.py) — precisa dele rodando na mesma máquina; se não
  // estiver, mostra erro na ação. Cada etapa varre o catálogo inteiro
  // (~80 mil produtos) então o total pode levar mais de 1 minuto.
  async function organizarAgora() {
    if (!termoAtivo || organizando) return
    setOrganizando(true)
    setErroAcao(null)
    avisar(`⏳ Rodando agentes para "${termoAtivo}"... pode levar até 1 minuto.`)
    try {
      const respostaAgentes = await fetch(`${API_LOCAL_URL}/rodar-agentes?q=${encodeURIComponent(termoAtivo)}`)
      const dadosAgentes = await respostaAgentes.json()
      if (!respostaAgentes.ok || dadosAgentes.ok === false) {
        throw new Error(dadosAgentes.erro ?? 'Erro ao rodar os agentes de matching')
      }

      avisar(`⏳ ${dadosAgentes.vinculados} anúncio(s) vinculado(s) — resolvendo duplicatas do catálogo...`)
      const respostaDedup = await fetch(`${API_LOCAL_URL}/deduplicar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termo: termoAtivo }),
      })
      const dadosDedup = await respostaDedup.json()
      if (!respostaDedup.ok || dadosDedup.ok === false) {
        throw new Error(dadosDedup.erro ?? 'Erro ao deduplicar o catálogo')
      }

      const resumo = `${dadosAgentes.vinculados} anúncio(s) vinculado(s), ${dadosDedup.grupos} duplicata(s) resolvida(s)`
      avisar(`✅ ${resumo} — atualizando lista...`)
      await executarBusca(termoAtivo)
      avisar(`✅ ${resumo}.`)
    } catch (erro) {
      setErroAcao(
        erro instanceof Error
          ? erro.message
          : 'Erro ao organizar anúncios — verifique se o servidor local (api_local.py) está rodando.'
      )
    } finally {
      setOrganizando(false)
    }
  }

  function toggleExpandido(chave: string) {
    setExpandido((atual) => ({ ...atual, [chave]: !atual[chave] }))
  }

  function toggleSelecao(id: number) {
    setSelecionados((atual) => {
      const novo = new Set(atual)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  function toggleSelecaoGrupo(grupo: GrupoAnuncios) {
    const idsGrupo = grupo.anuncios.map((a) => a.id)
    const todosSelecionados = idsGrupo.every((id) => selecionados.has(id))
    setSelecionados((atual) => {
      const novo = new Set(atual)
      if (todosSelecionados) {
        idsGrupo.forEach((id) => novo.delete(id))
      } else {
        idsGrupo.forEach((id) => novo.add(id))
      }
      return novo
    })
  }

  function limparSelecao() {
    setSelecionados(new Set())
  }

  // --- Ações da toolbar ---

  async function desvincular() {
    if (selecionados.size === 0) return
    setProcessando(true)
    setErroAcao(null)
    try {
      const resposta = await fetch('/api/catalogo/desvincular', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selecionados) }),
      })
      if (!resposta.ok) throw new Error('Erro ao desvincular')
      avisar(`${selecionados.size} anúncio(s) desvinculado(s).`)
      limparSelecao()
      await executarBusca(termoAtivo)
    } catch {
      setErroAcao('Erro ao desvincular os anúncios selecionados.')
    } finally {
      setProcessando(false)
    }
  }

  function abrirModalVincular() {
    setTermoVincular('')
    setResultadosVincular([])
    setModalVincularAberto(true)
  }

  // Busca produtos do catálogo enquanto o usuário digita no modal de
  // vincular, com debounce e um mínimo de caracteres pra não disparar uma
  // requisição a cada tecla.
  useEffect(() => {
    if (!modalVincularAberto) return

    const termo = termoVincular.trim()
    if (termo.length < MIN_CARACTERES_BUSCA_VINCULAR) {
      setResultadosVincular([])
      setBuscandoVincular(false)
      return
    }

    setBuscandoVincular(true)
    const timeoutId = setTimeout(async () => {
      try {
        const resposta = await fetch(`/api/catalogo?q=${encodeURIComponent(termo)}`)
        const dados = await resposta.json()
        setResultadosVincular(resposta.ok ? dados.produtos ?? [] : [])
      } catch {
        setResultadosVincular([])
      } finally {
        setBuscandoVincular(false)
      }
    }, DEBOUNCE_BUSCA_VINCULAR_MS)

    return () => clearTimeout(timeoutId)
  }, [termoVincular, modalVincularAberto])

  async function vincularAoProduto(produtoId: number, nomeProduto: string) {
    setProcessando(true)
    setErroAcao(null)
    try {
      const resposta = await fetch('/api/catalogo/vincular', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selecionados), produtoId }),
      })
      if (!resposta.ok) throw new Error('Erro ao vincular')
      avisar(`${selecionados.size} anúncio(s) vinculado(s) a "${nomeProduto}".`)
      setModalVincularAberto(false)
      limparSelecao()
      await executarBusca(termoAtivo)
    } catch {
      setErroAcao('Erro ao vincular os anúncios selecionados.')
    } finally {
      setProcessando(false)
    }
  }

  function abrirFormularioNovoProduto() {
    setFormularioNovoProduto({ ...PRODUTO_VAZIO, nome_canonico: termoAtivo })
  }

  async function confirmarNovoProdutoEVincular() {
    if (!formularioNovoProduto || !formularioNovoProduto.nome_canonico.trim()) return
    setProcessando(true)
    setErroAcao(null)
    try {
      const respostaCatalogo = await fetch('/api/catalogo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formularioNovoProduto),
      })
      if (!respostaCatalogo.ok) throw new Error('Erro ao criar produto')
      const dadosCatalogo = await respostaCatalogo.json()
      const produtoId: number | null = dadosCatalogo.id ?? null
      if (!produtoId) throw new Error('Produto criado sem id')

      const respostaVincular = await fetch('/api/catalogo/vincular', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selecionados), produtoId }),
      })
      if (!respostaVincular.ok) throw new Error('Erro ao vincular')

      avisar(`Produto "${formularioNovoProduto.nome_canonico}" criado e ${selecionados.size} anúncio(s) vinculado(s).`)
      setFormularioNovoProduto(null)
      limparSelecao()
      await executarBusca(termoAtivo)
    } catch {
      setErroAcao('Erro ao criar o produto e vincular os anúncios.')
    } finally {
      setProcessando(false)
    }
  }

  async function abrirEdicaoProduto(produtoId: number) {
    setErroAcao(null)
    setCarregandoEdicao(true)
    try {
      const resposta = await fetch(`/api/catalogo?id=${produtoId}`)
      const dados = await resposta.json()
      if (!resposta.ok || !dados.produto) throw new Error('Erro ao carregar produto')
      const produto = dados.produto as ProdutoCatalogo
      setProdutoEditando({
        id: produto.id,
        nome_canonico: produto.nome_canonico ?? '',
        categoria: produto.categoria ?? '',
        subcategoria: produto.subcategoria ?? '',
        marca: produto.marca ?? '',
        linha: produto.linha ?? '',
        variante: produto.variante ?? '',
      })
    } catch {
      setErroAcao('Erro ao carregar os dados do produto.')
    } finally {
      setCarregandoEdicao(false)
    }
  }

  async function salvarEdicaoProduto() {
    if (!produtoEditando || !produtoEditando.nome_canonico.trim()) return
    setProcessando(true)
    setErroAcao(null)
    try {
      const resposta = await fetch('/api/catalogo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(produtoEditando),
      })
      if (!resposta.ok) throw new Error('Erro ao salvar produto')
      avisar(`Produto "${produtoEditando.nome_canonico}" atualizado.`)
      setProdutoEditando(null)
      await executarBusca(termoAtivo)
    } catch {
      setErroAcao('Erro ao salvar as alterações do produto.')
    } finally {
      setProcessando(false)
    }
  }

  async function criarAlerta() {
    if (!user || !termoAtivo) return
    setProcessando(true)
    setErroAcao(null)
    try {
      const supabase = createClient()
      const { error } = await supabase.from('alertas_usuarios').insert({
        user_id: user.id,
        termo: termoAtivo,
        preco_limite: null,
        ativo: true,
      })
      if (error) throw error
      avisar(`Alerta criado para "${termoAtivo}".`)
    } catch {
      setErroAcao('Erro ao criar o alerta.')
    } finally {
      setProcessando(false)
    }
  }

  return (
    <div className="space-y-4 pb-24">
      {/* Busca */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          className={inputClass}
          placeholder="Buscar anúncios (ex.: Cafeteira EOS 2 em 1)"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && buscar()}
        />
        <button className={botaoPrimario} onClick={buscar} disabled={buscando || !termo.trim()}>
          {buscando ? 'Buscando...' : 'Buscar'}
        </button>
        <button
          className={`${botaoSecundario} inline-flex items-center gap-2`}
          onClick={organizarAgora}
          disabled={organizando || !termoAtivo}
          title="Roda os agentes de matching e deduplicação só para este termo — pode levar mais de 1 minuto"
        >
          {organizando && (
            <span className="inline-block h-3 w-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
          )}
          {organizando ? 'Organizando...' : '⚡ Organizar agora'}
        </button>
      </div>
      <p className="text-xs text-gray-500">
        Dica: use aspas para frase exata (&quot;Air Fryer EOS&quot;), + para incluir termo, - para excluir
      </p>

      {erro && <p className="text-red-400 text-sm">{erro}</p>}
      {mensagem && <p className="text-sm text-[#00c853]">{mensagem}</p>}
      {erroAcao && <p className="text-red-400 text-sm">{erroAcao}</p>}

      {jaBuscou && !buscando && grupos.length === 0 && !erro && (
        <p className="text-sm text-gray-400">Nenhum anúncio encontrado para &quot;{termoAtivo}&quot;.</p>
      )}

      {/* Grupos */}
      <div className="space-y-3">
        {grupos.map((grupo) => {
          const chave = chaveGrupo(grupo)
          const aberto = expandido[chave] ?? false
          const titulo = grupo.produto
            ? `${grupo.produto.nome_canonico}${grupo.produto.categoria ? ` | ${grupo.produto.categoria}` : ''}${grupo.produto.marca ? ` | ${grupo.produto.marca}` : ''}`
            : `Sem produto vinculado (${grupo.anuncios.length} anúncio(s))`
          const idsGrupo = grupo.anuncios.map((a) => a.id)
          const todosSelecionados = idsGrupo.length > 0 && idsGrupo.every((id) => selecionados.has(id))

          return (
            <div key={chave} className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl overflow-hidden">
              <div className="w-full flex items-center justify-between gap-3 p-4">
                <div
                  className="flex items-center gap-2 min-w-0 cursor-pointer"
                  onClick={() => toggleExpandido(chave)}
                >
                  <span className="font-semibold text-sm truncate">
                    {titulo}
                    {grupo.produto && (
                      <span className="text-gray-400 font-normal"> ({grupo.anuncios.length})</span>
                    )}
                  </span>
                  {grupo.produto && (
                    <button
                      type="button"
                      className="text-gray-400 hover:text-[#00c853] transition-colors shrink-0"
                      onClick={(e) => {
                        e.stopPropagation()
                        abrirEdicaoProduto(grupo.produto!.id)
                      }}
                      title="Editar produto"
                      aria-label="Editar produto"
                      disabled={carregandoEdicao}
                    >
                      ✏️
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="text-gray-400 text-xs shrink-0"
                  onClick={() => toggleExpandido(chave)}
                >
                  {aberto ? '▲ Recolher' : '▼ Expandir'}
                </button>
              </div>

              {aberto && (
                <div className="border-t border-[#2a2a2a]">
                  <div className="flex items-center gap-2 px-4 py-2 text-xs text-gray-400">
                    <input
                      type="checkbox"
                      className="accent-[#00c853]"
                      checked={todosSelecionados}
                      onChange={() => toggleSelecaoGrupo(grupo)}
                    />
                    <span>Selecionar todos deste grupo</span>
                  </div>
                  <div className="overflow-x-auto">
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
                        {grupo.anuncios.map((anuncio) => {
                          const { ano, mes } = formatarAnoMes(anuncio.data_criacao)
                          return (
                            <tr key={anuncio.id} className="border-b border-[#2a2a2a] last:border-0">
                              <td className="p-3">
                                <input
                                  type="checkbox"
                                  className="accent-[#00c853]"
                                  checked={selecionados.has(anuncio.id)}
                                  onChange={() => toggleSelecao(anuncio.id)}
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
                              <td className="p-3 whitespace-nowrap">{anuncio.loja_nome ?? '—'}</td>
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
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Toolbar flutuante */}
      {selecionados.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#1a1a1a] border-t border-[#2a2a2a] p-3">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-2">
            <span className="text-sm text-gray-300 mr-2">{selecionados.size} selecionado(s)</span>
            <button className={botaoSecundario} onClick={desvincular} disabled={processando}>
              Desvincular
            </button>
            <button className={botaoSecundario} onClick={abrirModalVincular} disabled={processando}>
              Vincular a produto existente
            </button>
            <button className={botaoSecundario} onClick={abrirFormularioNovoProduto} disabled={processando}>
              Criar produto e vincular
            </button>
            <button className={botaoPrimario} onClick={criarAlerta} disabled={processando || !termoAtivo}>
              Criar alerta
            </button>
            <button className="text-gray-500 hover:text-gray-300 text-sm ml-auto" onClick={limparSelecao}>
              Limpar seleção
            </button>
          </div>
        </div>
      )}

      {/* Modal: vincular a produto existente */}
      {modalVincularAberto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalVincularAberto(false)}
        >
          <div
            className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 w-full max-w-lg space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-semibold">Vincular a produto existente</h2>
            <input
              className={inputClass}
              placeholder="Buscar produto no catálogo"
              value={termoVincular}
              onChange={(e) => setTermoVincular(e.target.value)}
              autoFocus
            />

            <div className="max-h-72 overflow-y-auto space-y-2">
              {buscandoVincular && <p className="text-sm text-gray-400">Buscando...</p>}
              {!buscandoVincular &&
                resultadosVincular.map((produto) => (
                  <button
                    key={produto.id}
                    className="w-full text-left bg-[#0f0f0f] border border-[#2a2a2a] hover:border-[#00c853] rounded-lg p-3 text-sm transition-colors"
                    onClick={() => produto.id && vincularAoProduto(produto.id, produto.nome_canonico)}
                    disabled={processando}
                  >
                    {produto.nome_canonico} | {produto.categoria || '—'} | {produto.marca || '—'}
                  </button>
                ))}
              {!buscandoVincular &&
                termoVincular.trim().length >= MIN_CARACTERES_BUSCA_VINCULAR &&
                resultadosVincular.length === 0 && (
                  <p className="text-sm text-gray-400">Nenhum produto encontrado.</p>
                )}
            </div>

            <div className="flex justify-end">
              <button className={botaoSecundario} onClick={() => setModalVincularAberto(false)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: criar produto novo e vincular */}
      {formularioNovoProduto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setFormularioNovoProduto(null)}
        >
          <div
            className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 w-full max-w-lg space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-semibold">Criar produto e vincular</h2>

            <div>
              <label className="text-xs text-gray-400 mb-1 block">Nome canônico *</label>
              <input
                className={inputClass}
                value={formularioNovoProduto.nome_canonico}
                onChange={(e) =>
                  setFormularioNovoProduto({ ...formularioNovoProduto, nome_canonico: e.target.value })
                }
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Categoria</label>
                <input
                  className={inputClass}
                  value={formularioNovoProduto.categoria}
                  onChange={(e) => setFormularioNovoProduto({ ...formularioNovoProduto, categoria: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Subcategoria</label>
                <input
                  className={inputClass}
                  value={formularioNovoProduto.subcategoria}
                  onChange={(e) =>
                    setFormularioNovoProduto({ ...formularioNovoProduto, subcategoria: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Marca</label>
                <input
                  className={inputClass}
                  value={formularioNovoProduto.marca}
                  onChange={(e) => setFormularioNovoProduto({ ...formularioNovoProduto, marca: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Linha</label>
                <input
                  className={inputClass}
                  value={formularioNovoProduto.linha}
                  onChange={(e) => setFormularioNovoProduto({ ...formularioNovoProduto, linha: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Variante</label>
                <input
                  className={inputClass}
                  value={formularioNovoProduto.variante}
                  onChange={(e) => setFormularioNovoProduto({ ...formularioNovoProduto, variante: e.target.value })}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                className={botaoPrimario}
                onClick={confirmarNovoProdutoEVincular}
                disabled={processando || !formularioNovoProduto.nome_canonico.trim()}
              >
                {processando ? 'Salvando...' : 'Criar e vincular'}
              </button>
              <button className={botaoSecundario} onClick={() => setFormularioNovoProduto(null)} disabled={processando}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: editar produto existente */}
      {produtoEditando && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setProdutoEditando(null)}
        >
          <div
            className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 w-full max-w-lg space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-semibold">Editar produto</h2>

            <div>
              <label className="text-xs text-gray-400 mb-1 block">Nome canônico *</label>
              <input
                className={inputClass}
                value={produtoEditando.nome_canonico}
                onChange={(e) => setProdutoEditando({ ...produtoEditando, nome_canonico: e.target.value })}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Categoria</label>
                <input
                  className={inputClass}
                  value={produtoEditando.categoria}
                  onChange={(e) => setProdutoEditando({ ...produtoEditando, categoria: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Subcategoria</label>
                <input
                  className={inputClass}
                  value={produtoEditando.subcategoria}
                  onChange={(e) => setProdutoEditando({ ...produtoEditando, subcategoria: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Marca</label>
                <input
                  className={inputClass}
                  value={produtoEditando.marca}
                  onChange={(e) => setProdutoEditando({ ...produtoEditando, marca: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Linha</label>
                <input
                  className={inputClass}
                  value={produtoEditando.linha}
                  onChange={(e) => setProdutoEditando({ ...produtoEditando, linha: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Variante</label>
                <input
                  className={inputClass}
                  value={produtoEditando.variante}
                  onChange={(e) => setProdutoEditando({ ...produtoEditando, variante: e.target.value })}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                className={botaoPrimario}
                onClick={salvarEdicaoProduto}
                disabled={processando || !produtoEditando.nome_canonico.trim()}
              >
                {processando ? 'Salvando...' : 'Salvar'}
              </button>
              <button className={botaoSecundario} onClick={() => setProdutoEditando(null)} disabled={processando}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
