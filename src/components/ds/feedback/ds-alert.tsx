import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

type AlertVariant = 'info' | 'success' | 'warning' | 'danger'

interface DsAlertProps {
  variant?: AlertVariant
  title?: string
  children: ReactNode
  icon?: ReactNode
  className?: string
}

const alertStyles: Record<AlertVariant, React.CSSProperties> = {
  info:    { background: 'var(--ds-info-dim)',    borderColor: 'color-mix(in srgb, var(--ds-info) 30%, transparent)',    color: 'var(--ds-info)'    },
  success: { background: 'var(--ds-success-dim)', borderColor: 'color-mix(in srgb, var(--ds-success) 30%, transparent)', color: 'var(--ds-success)' },
  warning: { background: 'var(--ds-warning-dim)', borderColor: 'color-mix(in srgb, var(--ds-warning) 30%, transparent)', color: 'var(--ds-warning)' },
  danger:  { background: 'var(--ds-danger-dim)',  borderColor: 'color-mix(in srgb, var(--ds-danger) 30%, transparent)',  color: 'var(--ds-danger)'  },
}

export function DsAlert({ variant = 'info', title, children, icon, className }: DsAlertProps) {
  const styles = alertStyles[variant]
  return (
    <div
      className={cn('rounded-xl border p-4 flex gap-3', className)}
      style={{ background: styles.background, borderColor: styles.borderColor }}
    >
      {icon && (
        <span className="flex-shrink-0 mt-0.5" style={{ color: styles.color }}>
          {icon}
        </span>
      )}
      <div className="flex-1 min-w-0">
        {title && (
          <p className="text-sm font-medium mb-0.5" style={{ color: styles.color }}>
            {title}
          </p>
        )}
        <div className="text-sm" style={{ color: 'var(--ds-text-2)' }}>
          {children}
        </div>
      </div>
    </div>
  )
}
