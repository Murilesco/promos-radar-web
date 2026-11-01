'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import type { ProdutoComOfertas } from '@/lib/types'

function formatarPreco(valor: number | null): string {
  if (valor === null) return '—'
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatarTempo(dataStr: string | null): string {
  if (!dataStr) return ''
  const diffMs = Date.now() - new Date(dataStr).getTime()
  const horas = Math.floor(diffMs / 3_600_000)
  if (horas < 1) return 'agora'
  if (horas < 24) return `há ${horas}h`
  return `há ${Math.floor(horas / 24)}d`
}

type Props = { produto: ProdutoComOfertas }

export function CardProdutoLista({ produto }: Props) {
  const [imgError, setImgError] = useState(false)
  const [thumbFallback, setThumbFallback] = useState<string | null>(null)
  const href = `/produto/${encodeURIComponent(produto.nome_canonico)}`

  useEffect(() => {
    if (!produto.ml_thumbnail && !thumbFallback) {
      fetch(`/api/thumbnail?q=${encodeURIComponent(produto.nome_canonico)}`)
        .then(r => r.ok ? r.json() : null)
        .then(d => { if (d?.url) setThumbFallback(d.url) })
        .catch(() => {})
    }
  }, [produto.ml_thumbnail, produto.nome_canonico, thumbFallback])

  const thumbSrc = produto.ml_thumbnail ?? thumbFallback
  const temImagem = !!thumbSrc && !imgError

  return (
    <Link href={href} className="group block">
      <article className="bg-white border border-[#e8e5e0] rounded-xl overflow-hidden flex flex-row items-center gap-3 p-3 shadow-sm group-hover:shadow-md group-hover:border-[#b2dfdb] transition-all">
        {/* Imagem */}
        <div className="w-14 h-14 flex-shrink-0 bg-gray-50 rounded-lg flex items-center justify-center overflow-hidden border border-gray-100">
          {temImagem ? (
            <img
              src={thumbSrc!}
              alt={produto.nome_canonico}
              loading="lazy"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain p-1"
            />
          ) : (
            <span className="text-2xl text-gray-200 select-none">🛍️</span>
          )}
        </div>

        {/* Info principal */}
        <div className="flex-1 min-w-0">
          {produto.categoria && (
            <p className="text-xs text-gray-400 leading-none mb-0.5 truncate">{produto.categoria}</p>
          )}
          <p className="text-sm font-semibold text-gray-900 truncate leading-snug">
            {produto.nome_canonico}
          </p>
          {produto.marca && (
            <p className="text-xs text-gray-400 truncate">{produto.marca}</p>
          )}
        </div>

        {/* Preço + ofertas */}
        <div className="flex-shrink-0 text-right">
          <p className="text-xs text-gray-400 leading-none mb-0.5">a partir de</p>
          <p className="text-base font-bold text-[#00a844] leading-none">
            {formatarPreco(produto.melhor_preco)}
          </p>
          <p className="text-xs text-[#00a844] mt-1">
            {produto.num_ofertas} oferta{produto.num_ofertas !== 1 ? 's' : ''}
          </p>
          <p className="text-xs text-gray-400">{formatarTempo(produto.ultima_oferta)}</p>
        </div>
      </article>
    </Link>
  )
}
