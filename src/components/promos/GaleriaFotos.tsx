'use client'

import { useState } from 'react'
import { ShoppingBag } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Foto grande do produto com as miniaturas embaixo (como na página de uma loja). */
export function GaleriaFotos({ fotos, nome }: { fotos: string[]; nome: string }) {
  const [atual, setAtual] = useState(0)
  if (fotos.length === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface-2)]">
        <ShoppingBag aria-hidden className="h-16 w-16 text-[var(--ds-text-4)]" />
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--ds-border)] bg-white">
        {/* fotos do catálogo do Mercado Livre (endereço externo) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fotos[atual]} alt={nome} className="h-full w-full object-contain p-4" />
      </div>
      {fotos.length > 1 && (
        <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Fotos do produto">
          {fotos.map((f, i) => (
            <button
              key={f}
              type="button"
              onClick={() => setAtual(i)}
              aria-label={`Foto ${i + 1} de ${fotos.length}`}
              aria-pressed={i === atual}
              className={cn('aspect-square overflow-hidden rounded-lg border bg-white p-0.5', i === atual ? 'border-[var(--ds-primary)] ring-1 ring-[var(--ds-primary)]' : 'border-[var(--ds-border)]')}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f} alt="" className="h-full w-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
