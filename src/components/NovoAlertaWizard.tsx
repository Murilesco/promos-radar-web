'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useUser } from '@/hooks/useUser'
import { BuscaProduto } from '@/components/BuscaProduto'
import { TabelaAnuncios } from '@/components/TabelaAnuncios'
import { ConfirmarAlerta } from '@/components/ConfirmarAlerta'
import type { ProdutoCatalogo, Promocao } from '@/lib/types'

const PASSOS = ['Produto', 'Anúncios', 'Confirmar']

// Orquestra os 3 passos da criação de alerta com curadoria — cada passo é um
// componente próprio, o wizard só guarda o estado que passa de um pro outro.
export function NovoAlertaWizard() {
  const router = useRouter()
  const { user } = useUser()

  const [passo, setPasso] = useState(1)
  const [produto, setProduto] = useState<ProdutoCatalogo | null>(null)
  const [produtoEraNovo, setProdutoEraNovo] = useState(false)
  const [anunciosPreCarregados, setAnunciosPreCarregados] = useState<Promocao[]>([])
  const [anuncios, setAnuncios] = useState<Promocao[]>([])
  const [idsDesmarcados, setIdsDesmarcados] = useState<number[]>([])
  const [sucesso, setSucesso] = useState(false)

  function handleProdutoConfirmado(produtoConfirmado: ProdutoCatalogo, anunciosOrfaos?: Promocao[]) {
    setProduto(produtoConfirmado)
    // Guarda se o produto era novo no momento da confirmação (id null) — é
    // essa condição que decide se o Passo 3 deve VINCULAR os anúncios
    // selecionados (produto novo) ou DESVINCULAR os desmarcados (produto já
    // existente). Precisa ser capturado aqui porque produto.id muda depois
    // que o Passo 3 cria o produto no catálogo.
    setProdutoEraNovo(produtoConfirmado.id == null)
    setAnunciosPreCarregados(anunciosOrfaos ?? [])
    setPasso(2)
  }

  function handleAnunciosConfirmados(dados: { anuncios: Promocao[]; idsDesmarcados: number[] }) {
    setAnuncios(dados.anuncios)
    setIdsDesmarcados(dados.idsDesmarcados)
    setPasso(3)
  }

  function handleSucesso() {
    setSucesso(true)
    setTimeout(() => router.push('/alertas'), 1800)
  }

  if (sucesso) {
    return (
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 text-center">
        <p className="text-[#00c853] font-semibold text-lg">✅ Alerta criado com sucesso!</p>
        <p className="text-gray-400 text-sm mt-2">Redirecionando para seus alertas...</p>
      </div>
    )
  }

  if (!user) {
    return <div className="h-40 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl animate-pulse" />
  }

  return (
    <div>
      {/* Indicador de progresso 1/2/3 */}
      <div className="flex items-center gap-2 mb-8">
        {PASSOS.map((nome, indice) => {
          const numero = indice + 1
          const ativo = numero === passo
          const concluido = numero < passo
          return (
            <div key={nome} className="flex items-center gap-2 flex-1">
              <div
                className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold shrink-0 ${
                  ativo
                    ? 'bg-[#00c853] text-black'
                    : concluido
                      ? 'bg-[#00c853]/20 text-[#00c853] border border-[#00c853]'
                      : 'bg-[#1a1a1a] text-gray-500 border border-[#2a2a2a]'
                }`}
              >
                {numero}
              </div>
              <span className={`text-sm hidden sm:inline ${ativo ? 'text-white' : 'text-gray-500'}`}>
                {nome}
              </span>
              {numero < PASSOS.length && <div className="flex-1 h-px bg-[#2a2a2a]" />}
            </div>
          )
        })}
      </div>

      {passo === 1 && <BuscaProduto onConfirmar={handleProdutoConfirmado} />}

      {passo === 2 && produto && (
        <TabelaAnuncios
          produtoId={produto.id}
          anunciosPreCarregados={anunciosPreCarregados}
          onConfirmar={handleAnunciosConfirmados}
          onVoltar={() => setPasso(1)}
        />
      )}

      {passo === 3 && produto && (
        <ConfirmarAlerta
          produto={produto}
          produtoEraNovo={produtoEraNovo}
          anuncios={anuncios}
          idsDesmarcados={idsDesmarcados}
          userId={user.id}
          userEmail={user.email ?? ''}
          onSucesso={handleSucesso}
          onVoltar={() => setPasso(2)}
        />
      )}
    </div>
  )
}
