'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { FiltrosProdutos } from '@/lib/types'

type Props = {
  filtros: FiltrosProdutos
  onChange: (f: FiltrosProdutos) => void
}

const ORDENS: { valor: FiltrosProdutos['ordem']; label: string }[] = [
  { valor: 'recente', label: 'Mais recentes' },
  { valor: 'menor_preco', label: 'Menor preço' },
  { valor: 'mais_ofertas', label: 'Mais ofertas' },
]

export function FiltrosProdutosComp({ filtros, onChange }: Props) {
  const [buscaLocal, setBuscaLocal] = useState(filtros.busca)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const handleBusca = useCallback(
    (valor: string) => {
      setBuscaLocal(valor)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => onChange({ ...filtros, busca: valor }), 350)
    },
    [filtros, onChange]
  )

  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <div className="flex flex-col gap-3 mb-6">
      {/* Busca */}
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
          🔍
        </span>
        <input
          type="search"
          placeholder="Buscar produto, marca, modelo..."
          value={buscaLocal}
          onChange={(e) => handleBusca(e.target.value)}
          className="w-full bg-white border border-[#e8e5e0] rounded-xl pl-10 pr-4 py-3 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#00c853] shadow-sm transition-colors"
        />
      </div>

      {/* Tabs de ordenação */}
      <div className="flex gap-1 border-b border-[#e8e5e0]">
        {ORDENS.map(({ valor, label }) => (
          <button
            key={valor}
            onClick={() => onChange({ ...filtros, ordem: valor })}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              filtros.ordem === valor
                ? 'border-[#00c853] text-[#00a844]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
