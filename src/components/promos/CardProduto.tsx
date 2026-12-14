'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ShoppingBag } from 'lucide-react'
import type { ProdutoComOfertas } from '@/lib/promos/tipos'
import { formatarPreco, formatarTempo } from '@/lib/promos/formatar'
import { cn } from '@/lib/utils'

export type Visualizacao = 'grade' | 'compacto' | 'lista'

/** Foto do produto; sem foto no catálogo, pede uma de reserva ao /api/thumbnail (uma vez). */
function useFoto(produto: ProdutoComOfertas) {
  const [reserva, setReserva] = useState<string | null>(null)
  const [quebrou, setQuebrou] = useState(false)
  useEffect(() => {
    if (produto.ml_thumbnail) return
    const ctrl = new AbortController()
    fetch(`/api/thumbnail?q=${encodeURIComponent(produto.nome_canonico)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { url?: string | null } | null) => { if (d?.url) setReserva(d.url) })
      .catch(() => { /* sem foto de reserva: fica o ícone */ })
    return () => ctrl.abort()
  }, [produto.ml_thumbnail, produto.nome_canonico])
  const src = produto.ml_thumbnail ?? reserva
  return { src: src && !quebrou ? src : null, aoQuebrar: () => setQuebrou(true) }
}

function Foto({ produto, className }: { produto: ProdutoComOfertas; className?: string }) {
  const { src, aoQuebrar } = useFoto(produto)
  return (
    <div className={cn('flex items-center justify-center overflow-hidden bg-[var(--ds-surface-2)]', className)}>
      {src ? (
        // foto de outro domínio (Mercado Livre), tamanho variado: <img> simples, sem otimização do Next
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" onError={aoQuebrar} className="h-full w-full object-contain p-2" />
      ) : (
        <ShoppingBag aria-hidden className="h-1/3 w-1/3 text-[var(--ds-text-4)]" />
      )}
    </div>
  )
}

export function CardProduto({ produto, visualizacao }: { produto: ProdutoComOfertas; visualizacao: Visualizacao }) {
  const href = `/produto/${encodeURIComponent(produto.nome_canonico)}`
  const ofertas = `${produto.num_ofertas} oferta${produto.num_ofertas === 1 ? '' : 's'}`

  if (visualizacao === 'lista') {
    return (
      <Link href={href} className="group block">
        <article className="flex items-center gap-3 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface)] p-3 transition-shadow group-hover:shadow-[var(--ds-shadow-card-hover)]">
          <Foto produto={produto} className="h-14 w-14 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1">
            {produto.marca && <p className="text-xs text-[var(--ds-text-3)]">{produto.marca}</p>}
            <p className="line-clamp-2 text-sm font-medium">{produto.nome_canonico}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-semibold text-[var(--ds-primary)]">{formatarPreco(produto.melhor_preco)}</p>
            <p className="text-xs text-[var(--ds-text-3)]">{ofertas}</p>
          </div>
        </article>
      </Link>
    )
  }

  const compacto = visualizacao === 'compacto'
  return (
    <Link href={href} className="group block h-full">
      <article className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface)] transition-shadow group-hover:shadow-[var(--ds-shadow-card-hover)]">
        <Foto produto={produto} className="aspect-square w-full" />
        <div className={cn('flex flex-1 flex-col gap-1', compacto ? 'p-2' : 'p-3')}>
          {!compacto && produto.marca && <p className="text-xs text-[var(--ds-text-3)]">{produto.marca}</p>}
          <p className={cn('line-clamp-2 flex-1 font-medium leading-snug', compacto ? 'text-xs' : 'text-sm')}>{produto.nome_canonico}</p>
          {!compacto && <p className="text-xs text-[var(--ds-text-3)]">a partir de</p>}
          <p className={cn('font-semibold text-[var(--ds-primary)]', compacto ? 'text-sm' : 'text-lg')}>{formatarPreco(produto.melhor_preco)}</p>
          {!compacto && (
            <div className="flex items-center justify-between border-t border-[var(--ds-border)] pt-1.5 text-xs text-[var(--ds-text-3)]">
              <span>{ofertas}</span>
              <span>{formatarTempo(produto.ultima_oferta)}</span>
            </div>
          )}
        </div>
      </article>
    </Link>
  )
}
