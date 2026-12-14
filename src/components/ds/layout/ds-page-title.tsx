import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Título de página (h1). Toda página usa este componente, sem <h1> solto. */
export function DsPageTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cn('text-2xl font-semibold tracking-tight text-[var(--ds-text)] leading-tight', className)}>{children}</h1>
}
