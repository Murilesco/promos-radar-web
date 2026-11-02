'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Categoria, FiltrosBusca, Loja } from '@/lib/types'

type Props = {
  categorias: Categoria[]
  lojas: Loja[]
  filtros: FiltrosBusca
  onChange: (filtros: FiltrosBusca) => void
}

const ORDENS: { valor: FiltrosBusca['ordem']; label: string }[] = [
  { valor: 'recente', label: 'Recentes' },
  { valor: 'menor_preco', label: 'Menor preço' },
  { valor: 'maior_desconto', label: 'Maior desconto' },
]

export function FiltrosBuscaComp({ categorias, lojas, filtros, onChange }: Props) {
  const [buscaLocal, setBuscaLocal] = useState(filtros.busca)
  const timerRef = useRef<ReturnType<typeof setTimeout>>()

  const handleBusca = useCallback(
    (valor: string) => {
      setBuscaLocal(valor)
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        onChange({ ...filtros, busca: valor })
      }, 300)
    },
    [filtros, onChange]
  )

  useEffect(() => () => clearTimeout(timerRef.current), [])

  return (
    <div className="flex flex-col gap-3 mb-6">
      {/* Linha 1: busca + categoria */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          placeholder="Buscar produto..."
          value={buscaLocal}
          onChange={(e) => handleBusca(e.target.value)}
          className="flex-1 bg-white border border-[#e8e5e0] rounded-xl px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#00c853] shadow-sm transition-colors"
        />
        <select
          value={filtros.categoriaId}
          onChange={(e) => onChange({ ...filtros, categoriaId: e.target.value })}
          className="bg-white border border-[#e8e5e0] rounded-xl px-3 py-2.5 text-sm text-gray-700 focus:outline-none focus:border-[#00c853] shadow-sm transition-colors cursor-pointer sm:w-48"
        >
          <option value="">Todas as categorias</option>
          {categorias.map((c) => (
            <option key={c.id} value={String(c.id)}>{c.nome}</option>
          ))}
        </select>
      </div>

      {/* Chips de loja — scroll horizontal sem scrollbar */}
      {lojas.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => onChange({ ...filtros, lojaId: '' })}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              !filtros.lojaId
                ? 'bg-[#00c853] border-[#00c853] text-white'
                : 'bg-white border-[#e8e5e0] text-gray-600 hover:border-[#00c853] hover:text-gray-900'
            }`}
          >
            Todas
          </button>
          {lojas.map((loja) => (
            <button
              key={loja.id}
              onClick={() => onChange({ ...filtros, lojaId: String(loja.id) })}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                filtros.lojaId === String(loja.id)
                  ? 'bg-[#00c853] border-[#00c853] text-white'
                  : 'bg-white border-[#e8e5e0] text-gray-600 hover:border-[#00c853] hover:text-gray-900'
              }`}
            >
              {loja.nome}
            </button>
          ))}
        </div>
      )}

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
