import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

interface DsKpiStripProps {
  children: ReactNode
  cols?: 2 | 3 | 4 | 5
  className?: string
}

const colsMap = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5',
}

export function DsKpiStrip({ children, cols = 4, className }: DsKpiStripProps) {
  return (
    <div className={cn('grid gap-3', colsMap[cols], className)}>
      {children}
    </div>
  )
}
