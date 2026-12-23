'use client'

import { useMemo, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { DsBadge } from '@/components/ds/data/ds-badge'
import { DsCard } from '@/components/ds/layout/ds-card'
import { Button } from '@/components/ui/button'
import { descontoPercentual, formatarDataHora, formatarPreco, formatarTempo, linkSeguro } from '@/lib/promos/formatar'
import { logoUrl } from '@/lib/promos/lojas'
import type { Oferta } from '@/lib/promos/tipos'
import { cn } from '@/lib/utils'

type Ordem = 'recente' | 'preco'

function LinhaOferta({ oferta, melhor }: { oferta: Oferta; melhor: boolean }) {
  const link = linkSeguro(oferta.link)
  const desconto = descontoPercentual(oferta.preco, oferta.preco_de)
  const logo = logoUrl(oferta.loja_nome, 32)
  return (
    <DsCard padding="none" className={cn('overflow-hidden', melhor && 'border-[var(--ds-primary)]')}>
      {melhor && <div className="bg-[var(--ds-primary-dim)] px-4 py-1.5 text-xs font-semibold text-[var(--ds-primary)]">MENOR PREÇO JÁ VISTO</div>}
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 sm:w-52 sm:shrink-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--ds-border)] bg-[var(--ds-surface-2)] text-xs font-bold">
              {/* ícone do site da loja (serviço de favicons do Google) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logo ? <img src={logo} alt="" width={20} height={20} /> : (oferta.loja_nome ?? 'L').charAt(0).toUpperCase()}
            </span>
            <div>
              <p className="text-sm font-semibold leading-none">{oferta.loja_nome ?? 'Loja'}</p>
              <p className="mt-1 text-xs text-[var(--ds-text-3)]">
                Visto em {formatarDataHora(oferta.data_criacao)} · {formatarTempo(oferta.data_criacao)}
              </p>
            </div>
          </div>
          <div className="flex flex-1 flex-wrap items-baseline gap-2">
            <span className={cn('text-2xl font-bold', melhor && 'text-[var(--ds-primary)]')}>{formatarPreco(oferta.preco)}</span>
            {desconto && <span className="text-sm text-[var(--ds-text-3)] line-through">{formatarPreco(oferta.preco_de)}</span>}
            {desconto && <DsBadge variant="danger">-{desconto}%</DsBadge>}
          </div>
          {link ? (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={cn(
                'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-semibold',
                melhor ? 'bg-[var(--ds-primary)] text-[var(--ds-primary-fg)]' : 'border border-[var(--ds-border-2)] hover:bg-[var(--ds-surface-2)]',
              )}
            >
              Abrir oferta <ExternalLink aria-hidden className="h-4 w-4" />
            </a>
          ) : (
            <span className="shrink-0 rounded-lg bg-[var(--ds-surface-2)] px-5 py-2.5 text-sm text-[var(--ds-text-3)]">Link indisponível</span>
          )}
        </div>
        {oferta.produto && (
          <div className="rounded-lg bg-[var(--ds-surface-2)] px-3 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ds-text-3)]">Texto do anúncio</p>
            <p className="line-clamp-3 text-xs text-[var(--ds-text-2)]">{oferta.produto}</p>
          </div>
        )}
      </div>
    </DsCard>
  )
}

function ordenar(ofertas: Oferta[], ordem: Ordem): Oferta[] {
  const quando = (o: Oferta) => (o.data_criacao ? new Date(o.data_criacao).getTime() : 0)
  return [...ofertas].sort((a, b) => (ordem === 'preco' ? (a.preco ?? Infinity) - (b.preco ?? Infinity) || quando(b) - quando(a) : quando(b) - quando(a)))
}

/**
 * Histórico de ofertas do produto, como no Buscapé: cada oferta com preço, data e link (oferta antiga pode já ter
 * acabado na loja). `outras` = combos e acessórios que citam o produto: aparecem recolhidos e fora do menor preço.
 */
export function HistoricoOfertas({ ofertas, outras }: { ofertas: Oferta[]; outras: Oferta[] }) {
  const [ordem, setOrdem] = useState<Ordem>('recente')
  const lista = useMemo(() => ordenar(ofertas, ordem), [ofertas, ordem])
  const menorId = useMemo(() => ordenar(ofertas, 'preco')[0]?.id, [ofertas])

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Histórico de ofertas</h2>
          <p className="text-xs text-[var(--ds-text-3)]">Oferta antiga pode já ter acabado na loja; o link continua aqui para conferir.</p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Ordenar ofertas">
          <Button size="sm" variant={ordem === 'recente' ? 'default' : 'outline'} aria-pressed={ordem === 'recente'} onClick={() => setOrdem('recente')}>Mais recentes</Button>
          <Button size="sm" variant={ordem === 'preco' ? 'default' : 'outline'} aria-pressed={ordem === 'preco'} onClick={() => setOrdem('preco')}>Menor preço</Button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {lista.map((o) => <LinhaOferta key={o.id} oferta={o} melhor={o.id === menorId} />)}
      </div>
      {outras.length > 0 && (
        <details className="rounded-xl border border-[var(--ds-border)] p-3">
          <summary className="cursor-pointer text-sm font-medium">
            {outras.length} combo{outras.length === 1 ? '' : 's'} ou acessório{outras.length === 1 ? '' : 's'} que citam este produto (fora do menor preço)
          </summary>
          <div className="mt-3 flex flex-col gap-2">
            {ordenar(outras, 'recente').map((o) => <LinhaOferta key={o.id} oferta={o} melhor={false} />)}
          </div>
        </details>
      )}
    </section>
  )
}
