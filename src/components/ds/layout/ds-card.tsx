import { cn } from '@/lib/utils'
import type { HTMLAttributes } from 'react'

interface DsCardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'sm' | 'md' | 'lg' | 'none'
  accent?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'none'
}

const paddingMap = {
  none: '',
  sm:   'p-3',
  md:   'p-4 sm:p-5',
  lg:   'p-5 sm:p-6',
}

const accentMap = {
  none:    '',
  primary: 'border-l-2 border-l-[var(--ds-primary)]',
  success: 'border-l-2 border-l-[var(--ds-success)]',
  warning: 'border-l-2 border-l-[var(--ds-warning)]',
  danger:  'border-l-2 border-l-[var(--ds-danger)]',
  info:    'border-l-2 border-l-[var(--ds-info)]',
}

export function DsCard({
  children,
  className,
  padding = 'md',
  accent = 'none',
  ...props
}: DsCardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border transition-colors duration-150',
        'bg-[var(--ds-surface)] border-[var(--ds-border)]',
        paddingMap[padding],
        accentMap[accent],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
