'use client'

import { useState } from 'react'
import type { Promocao } from '@/lib/types'
import { ModalAlerta } from './ModalAlerta'
import { useUser } from '@/hooks/useUser'
import { createClient } from '@/lib/supabase/client'

function formatarTempo(dataStr: string | null): string {
  if (!dataStr) return ''
  const diffMs = Date.now() - new Date(dataStr).getTime()
  const horas = Math.floor(diffMs / 3_600_000)
  if (horas < 1) return 'agora'
  if (horas < 24) return `há ${horas}h`
  return `há ${Math.floor(horas / 24)}d`
}

function formatarPreco(valor: number | null): string {
  if (valor === null) return '—'
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function limparNome(texto: string | null): string {
  if (!texto) return 'Produto sem nome'
  return texto
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/[^\p{L}\p{N}\p{P}\p{Z}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Produto sem nome'
}

const PRODUTO_TRUNCADO_MAX = 60

function truncar(texto: string, max: number): string {
  return texto.length > max ? `${texto.slice(0, max).trimEnd()}…` : texto
}

type Props = { promo: Promocao }

export function CardPromocao({ promo }: Props) {
  const { user } = useUser()
  const [modalAberto, setModalAberto] = useState(false)
  const [imgError, setImgError] = useState(false)

  const nomeLimpo = limparNome(promo.produto)
  const nomeCanonico = promo.nome_canonico?.trim() || null
  const nomeLoja = promo.lojas?.nome ?? 'Loja'
  const preco_de = promo.preco_de
  const desconto =
    preco_de && promo.preco && preco_de > promo.preco
      ? Math.round(((preco_de - promo.preco) / preco_de) * 100)
      : null
  const temImagem = !!promo.ml_thumbnail && !imgError

  async function handleAlertar() {
    if (!user) {
      const supabase = createClient()
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      })
      return
    }
    setModalAberto(true)
  }

  return (
    <>
      <article className="bg-white border border-[#e8e5e0] rounded-xl overflow-hidden flex flex-col shadow-sm hover:shadow-md hover:border-[#b2dfdb] transition-all">
        {/* Imagem do produto */}
        <div className="w-full aspect-square bg-gray-50 flex items-center justify-center overflow-hidden">
          {temImagem ? (
            <img
              src={promo.ml_thumbnail!}
              alt={nomeCanonico || nomeLimpo}
              loading="lazy"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain p-3"
            />
          ) : (
            <span className="text-5xl text-gray-200 select-none">🛍️</span>
          )}
        </div>

        <div className="p-3 flex flex-col gap-2 flex-1">
          {/* Loja + tempo */}
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-gray-500 truncate">{nomeLoja}</span>
            <span className="ml-2 flex-shrink-0 text-gray-400">{formatarTempo(promo.data_criacao)}</span>
          </div>

          {/* Nome do produto */}
          <div className="flex-1 min-h-[3rem]">
            {nomeCanonico ? (
              <>
                <p className="text-sm font-semibold text-gray-900 line-clamp-2 leading-snug">
                  {nomeCanonico}
                </p>
                <p className="text-xs text-gray-400 line-clamp-1 mt-0.5">{nomeLimpo}</p>
              </>
            ) : (
              <p className="text-sm text-gray-800 line-clamp-3 leading-snug">
                {truncar(nomeLimpo, PRODUTO_TRUNCADO_MAX)}
              </p>
            )}
          </div>

          {/* Preços */}
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-lg font-bold text-[#00a844]">
              {formatarPreco(promo.preco)}
            </span>
            {preco_de !== null && (
              <span className="text-xs text-gray-400 line-through">
                {formatarPreco(preco_de)}
              </span>
            )}
            {desconto !== null && desconto > 0 && (
              <span className="ml-auto text-xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-semibold border border-emerald-100">
                -{desconto}%
              </span>
            )}
          </div>

          {/* Ações */}
          <div className="flex gap-2 mt-1">
            {promo.link ? (
              <a
                href={promo.link}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 text-center py-2 rounded-lg bg-[#00c853] hover:bg-[#00b848] text-white text-sm font-semibold transition-colors"
              >
                Ver oferta
              </a>
            ) : (
              <span className="flex-1 text-center py-2 rounded-lg bg-gray-100 text-gray-400 text-sm cursor-not-allowed">
                Sem link
              </span>
            )}
            <button
              onClick={handleAlertar}
              aria-label="Criar alerta para este produto"
              className="px-3 py-2 rounded-lg border border-gray-200 hover:border-[#00c853] text-gray-400 hover:text-[#00c853] text-sm transition-colors"
            >
              🔔
            </button>
          </div>
        </div>
      </article>

      {modalAberto && user && (
        <ModalAlerta
          termoInicial={nomeLimpo}
          onFechar={() => setModalAberto(false)}
          onSalvo={() => setModalAberto(false)}
        />
      )}
    </>
  )
}
