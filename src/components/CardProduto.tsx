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

type Props = { produto: ProdutoComOfertas; compacto?: boolean }

export function CardProduto({ produto, compacto = false }: Props) {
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
      <article className="bg-white border border-[#e8e5e0] rounded-xl overflow-hidden flex flex-col shadow-sm group-hover:shadow-md group-hover:border-[#b2dfdb] transition-all h-full">
        {/* Imagem */}
        <div className="w-full aspect-square bg-gray-50 flex items-center justify-center overflow-hidden">
          {temImagem ? (
            <img
              src={thumbSrc!}
              alt={produto.nome_canonico}
              loading="lazy"
              onError={() => setImgError(true)}
              className={`w-full h-full object-contain ${compacto ? 'p-1' : 'p-3'}`}
            />
          ) : (
            <span className={`text-gray-200 select-none ${compacto ? 'text-3xl' : 'text-5xl'}`}>🛍️</span>
          )}
        </div>

        <div className={`flex flex-col gap-1.5 flex-1 ${compacto ? 'p-2' : 'p-3 gap-2'}`}>
          {/* Marca (só no modo normal) */}
          {!compacto && produto.marca && (
            <p className="text-xs text-gray-400 leading-none">{produto.marca}</p>
          )}

          {/* Nome */}
          <p className={`font-semibold text-gray-900 leading-snug flex-1 ${compacto ? 'text-xs line-clamp-2' : 'text-sm line-clamp-2'}`}>
            {produto.nome_canonico}
          </p>

          {/* Melhor preço */}
          {!compacto && (
            <p className="text-xs text-gray-400 mb-0">a partir de</p>
          )}
          <span className={`font-bold text-[#00a844] ${compacto ? 'text-sm' : 'text-lg'}`}>
            {formatarPreco(produto.melhor_preco)}
          </span>

          {/* Rodapé: n ofertas + tempo */}
          <div className={`flex items-center justify-between text-xs pt-1 border-t border-gray-100 ${compacto ? 'flex-col items-start gap-0.5' : ''}`}>
            <span className="bg-[#00c853]/10 text-[#00a844] px-1.5 py-0.5 rounded-full font-semibold">
              {compacto
                ? produto.num_ofertas
                : `Ver em ${produto.num_ofertas} oferta${produto.num_ofertas !== 1 ? 's' : ''}`}
            </span>
            {!compacto && <span className="text-gray-400">{formatarTempo(produto.ultima_oferta)}</span>}
          </div>
        </div>
      </article>
    </Link>
  )
}
