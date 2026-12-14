import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

interface DsSectionTitleProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  divider?: boolean
  className?: string
}

export function DsSectionTitle({
  title,
  subtitle,
  actions,
  divider = false,
  className,
}: DsSectionTitleProps) {
  return (
    <div className={cn('mb-4', divider && 'pb-3 border-b border-[var(--ds-border)]', className)}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-medium text-[var(--ds-text)]">{title}</h2>
          {subtitle && (
            <p className="text-xs text-[var(--ds-text-3)] mt-0.5">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}
