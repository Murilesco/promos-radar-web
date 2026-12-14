import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'
import { DsPageTitle } from './ds-page-title'

interface DsPageHeaderProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  breadcrumb?: string[]
  className?: string
}

export function DsPageHeader({
  title,
  subtitle,
  actions,
  breadcrumb,
  className,
}: DsPageHeaderProps) {
  return (
    <div className={cn('mb-6', className)}>
      {breadcrumb && breadcrumb.length > 0 && (
        <div className="flex items-center gap-1.5 mb-2">
          {breadcrumb.map((crumb, i) => (
            <span key={i} className="flex items-center gap-1.5">
              {i > 0 && (
                <span className="text-[var(--ds-text-4)] text-sm">/</span>
              )}
              <span
                className={cn(
                  'text-sm',
                  i === breadcrumb.length - 1
                    ? 'text-[var(--ds-text-3)]'
                    : 'text-[var(--ds-text-3)] hover:text-[var(--ds-text-2)] cursor-pointer transition-colors'
                )}
              >
                {crumb}
              </span>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <DsPageTitle>{title}</DsPageTitle>
          {subtitle && (
            <p className="mt-1 text-sm text-[var(--ds-text-2)]">{subtitle}</p>
          )}
        </div>
        {actions && (
          <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
            {actions}
          </div>
        )}
      </div>
    </div>
  )
}
