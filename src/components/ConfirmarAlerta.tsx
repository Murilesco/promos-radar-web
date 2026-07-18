'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { ProdutoCatalogo, Promocao } from '@/lib/types'

interface Props {
  produto: ProdutoCatalogo
  produtoEraNovo: boolean
  anuncios: Promocao[]
  idsDesmarcados: number[]
  userId: string
  userEmail: string
  onSucesso: () => void
  onVoltar: () => void
}

const botaoPrimario =
  'bg-[#00c853] hover:bg-[#00e060] text-black text-sm font-semibold rounded-lg px-4 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
const botaoSecundario =
  'border border-[#2a2a2a] hover:border-[#00c853] text-gray-400 hover:text-[#00c853] transition-colors text-sm font-semibold rounded-lg px-4 py-2'

// Passo 3 — grava o produto (se novo/editado), desvincula os anúncios
// desmarcados, cria o alerta no Supabase e dispara o email de confirmação.
export function ConfirmarAlerta({
  produto,
  produtoEraNovo,
  anuncios,
  idsDesmarcados,
  userId,
  userEmail,
  onSucesso,
  onVoltar,
}: Props) {
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const idsDesmarcadosSet = new Set(idsDesmarcados)
  const anunciosVinculados = anuncios.filter((a) => !idsDesmarcadosSet.has(a.id))

  async function salvar() {
    setSalvando(true)
    setErro(null)

    try {
      // 1. Cria ou atualiza o produto no catálogo. Captura o id retornado —
      // se o produto era novo, é o id recém-gerado (precisa dele pra
      // vincular os anúncios órfãos no passo 2 abaixo).
      const respostaCatalogo = await fetch('/api/catalogo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(produto),
      })
      if (!respostaCatalogo.ok) {
        const dadosErro = await respostaCatalogo.json().catch(() => ({}))
        throw new Error(dadosErro.erro ?? 'Erro ao salvar produto no catálogo')
      }
      const dadosCatalogo = await respostaCatalogo.json()
      const produtoId: number | null = dadosCatalogo.id ?? produto.id

      // 2. Produto novo: vincula os anúncios órfãos selecionados ao produto
      // recém-criado. Produto existente: desvincula os anúncios desmarcados.
      if (produtoEraNovo) {
        if (produtoId && anunciosVinculados.length > 0) {
          await fetch('/api/catalogo/vincular', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: anunciosVinculados.map((a) => a.id), produtoId }),
          })
        }
      } else if (idsDesmarcados.length > 0) {
        await fetch('/api/catalogo/desvincular', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: idsDesmarcados }),
        })
      }

      // 3. Cria o alerta no Supabase
      const supabase = createClient()
      const { error: erroAlerta } = await supabase.from('alertas_usuarios').insert({
        user_id: userId,
        termo: produto.nome_canonico,
        preco_limite: null,
        ativo: true,
      })
      if (erroAlerta) throw erroAlerta

      // 4. Dispara o email de confirmação (com o histórico em PDF anexo)
      await fetch('/api/alertas/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinatario: userEmail,
          nome_canonico: produto.nome_canonico,
          anuncios: anunciosVinculados,
        }),
      })

      onSucesso()
    } catch (e) {
      console.error('Erro ao salvar alerta:', e)
      setErro('Erro ao salvar o alerta. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 space-y-3">
        <h2 className="font-semibold">Revise antes de salvar</h2>
        <p className="text-sm text-gray-400">
          Produto: <span className="text-white">{produto.nome_canonico}</span>
        </p>
        <p className="text-sm text-gray-400">
          Anúncios que ficarão vinculados: <span className="text-white">{anunciosVinculados.length}</span>
        </p>
        {idsDesmarcados.length > 0 && (
          <p className="text-sm text-gray-400">
            {produtoEraNovo ? 'Anúncios que ficarão sem vínculo' : 'Anúncios que serão desvinculados'}:{' '}
            <span className="text-white">{idsDesmarcados.length}</span>
          </p>
        )}
        {userEmail && (
          <p className="text-xs text-gray-500">
            Você receberá um email de confirmação em {userEmail} com o histórico em PDF anexado.
          </p>
        )}
      </div>

      {erro && <p className="text-red-400 text-sm">{erro}</p>}

      <div className="flex gap-3">
        <button className={botaoSecundario} onClick={onVoltar} disabled={salvando}>
          Voltar
        </button>
        <button className={botaoPrimario} onClick={salvar} disabled={salvando}>
          {salvando ? 'Salvando...' : 'Salvar e criar alerta'}
        </button>
      </div>
    </div>
  )
}
