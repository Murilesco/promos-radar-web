'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Categoria, FiltrosBusca, Loja } from '@/lib/types'

type Props = {
  categorias: Categoria[]
  lojas: Loja[]
  filtros: FiltrosBusca
  onChange: (filtros: FiltrosBusca) => void
}

export function FiltrosBuscaComp({ categorias, lojas, filtros, onChange }: Props) {
  // Estado local do campo de busca para o debounce
  const [buscaLocal, setBuscaLocal] = useState(filtros.busca)
  const timerRef = useRef<ReturnType<typeof setTimeout>>()

  // Debounce de 300ms: só aciona onChange após parar de digitar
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

  const selectClass =
    'bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-[#00c853] transition-colors cursor-pointer'

  return (
    <div className="flex flex-col sm:flex-row gap-3 mb-6">
      {/* Busca por texto */}
      <input
        type="search"
        placeholder="Buscar produto..."
        value={buscaLocal}
        onChange={(e) => handleBusca(e.target.value)}
        className="flex-1 bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2 text-sm text-gray-100 placeholder-gray-600 focus:outline-none focus:border-[#00c853] transition-colors"
      />

      {/* Categoria */}
      <select
        value={filtros.categoriaId}
        onChange={(e) => onChange({ ...filtros, categoriaId: e.target.value })}
        className={selectClass}
      >
        <option value="">Todas as categorias</option>
        {categorias.map((c) => (
          <option key={c.id} value={String(c.id)}>{c.nome}</option>
        ))}
      </select>

      {/* Loja */}
      <select
        value={filtros.lojaId}
        onChange={(e) => onChange({ ...filtros, lojaId: e.target.value })}
        className={selectClass}
      >
        <option value="">Todas as lojas</option>
        {lojas.map((l) => (
          <option key={l.id} value={String(l.id)}>{l.nome}</option>
        ))}
      </select>

      {/* Ordenação */}
      <select
        value={filtros.ordem}
        onChange={(e) =>
          onChange({ ...filtros, ordem: e.target.value as FiltrosBusca['ordem'] })
        }
        className={selectClass}
      >
        <option value="recente">Mais recentes</option>
        <option value="menor_preco">Menor preço</option>
        <option value="maior_desconto">Maior desconto</option>
      </select>
    </div>
  )
}
