import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

interface DsEmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function DsEmptyState({ icon, title, description, action, className }: DsEmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-12 px-6 text-center rounded-xl',
        'border border-dashed',
        className,
      )}
      style={{
        borderColor: 'var(--ds-border-2)',
        background: 'var(--ds-surface)',
      }}
    >
      {icon && (
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
          style={{ background: 'var(--ds-primary-dim)', color: 'var(--ds-primary)' }}
        >
          {icon}
        </div>
      )}
      <p className="text-sm font-medium mb-1" style={{ color: 'var(--ds-text)' }}>
        {title}
      </p>
      {description && (
        <p className="text-sm mb-4" style={{ color: 'var(--ds-text-3)' }}>
          {description}
        </p>
      )}
      {action}
    </div>
  )
}
