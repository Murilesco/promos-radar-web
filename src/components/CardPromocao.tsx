'use client'

import { useState } from 'react'
import type { Promocao } from '@/lib/types'
import { ModalAlerta } from './ModalAlerta'
import { useUser } from '@/hooks/useUser'
import { createClient } from '@/lib/supabase/client'

// Converte timestamp para "há Xh" ou "há Xd"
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

// Remove markdown do Telegram (**negrito**, __itálico__) e emojis do nome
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

  const nomeLimpo = limparNome(promo.produto)
  const nomeCanonico = promo.nome_canonico?.trim() || null
  const nomeLoja = promo.lojas?.nome ?? 'Loja'
  const preco_de = promo.preco_de
  const desconto =
    preco_de && promo.preco && preco_de > promo.preco
      ? Math.round(((preco_de - promo.preco) / preco_de) * 100)
      : null

  async function handleAlertar() {
    if (!user) {
      // Usuário não logado — inicia OAuth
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
      <article className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-4 flex flex-col gap-3 hover:border-[#3a3a3a] transition-colors">
        {/* Loja + tempo */}
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span className="font-medium text-gray-400 truncate">{nomeLoja}</span>
          <span className="ml-2 flex-shrink-0">{formatarTempo(promo.data_criacao)}</span>
        </div>

        {/* Nome do produto — nome_canonico do catálogo em destaque, com o
            texto original do anúncio como subtítulo, quando disponível */}
        <div className="flex-1 min-h-[3.75rem]">
          {nomeCanonico ? (
            <>
              <p className="text-sm font-semibold text-gray-100 line-clamp-2 leading-relaxed">
                {nomeCanonico}
              </p>
              <p className="text-xs text-gray-500 line-clamp-1 mt-1">{nomeLimpo}</p>
            </>
          ) : (
            <p className="text-sm text-gray-100 line-clamp-3 leading-relaxed">
              {truncar(nomeLimpo, PRODUTO_TRUNCADO_MAX)}
            </p>
          )}
        </div>

        {/* Preços */}
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-xl font-bold text-[#00c853]">
            {formatarPreco(promo.preco)}
          </span>
          {preco_de !== null && (
            <span className="text-sm text-gray-500 line-through">
              {formatarPreco(preco_de)}
            </span>
          )}
          {desconto !== null && desconto > 0 && (
            <span className="ml-auto text-xs bg-[#00c853]/10 text-[#00c853] px-1.5 py-0.5 rounded font-medium">
              -{desconto}%
            </span>
          )}
        </div>

        {/* Ações */}
        <div className="flex gap-2">
          {promo.link ? (
            <a
              href={promo.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 text-center py-1.5 rounded-lg bg-[#00c853] hover:bg-[#00e060] text-black text-sm font-semibold transition-colors"
            >
              Ver oferta
            </a>
          ) : (
            <span className="flex-1 text-center py-1.5 rounded-lg bg-[#1f1f1f] text-gray-600 text-sm cursor-not-allowed">
              Sem link
            </span>
          )}
          <button
            onClick={handleAlertar}
            aria-label="Criar alerta para este produto"
            className="px-3 py-1.5 rounded-lg border border-[#2a2a2a] hover:border-[#00c853] text-gray-400 hover:text-[#00c853] text-sm transition-colors"
          >
            🔔
          </button>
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
