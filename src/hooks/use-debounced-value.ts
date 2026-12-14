'use client'

import { useEffect, useState } from 'react'

/** Devolve `value` só depois de ele ficar parado por `delayMs` (ex.: busca digitada). */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState<T>(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(t)
  }, [value, delayMs])
  return debounced
}
