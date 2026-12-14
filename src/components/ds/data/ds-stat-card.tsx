import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

type TrendDirection = 'up' | 'down' | 'neutral'

interface DsStatCardProps {
  label: string
  value: string | number
  sub?: string
  icon?: ReactNode
  trend?: {
    value: string
    direction: TrendDirection
    label?: string
  }
  accent?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'
  className?: string
  /** Torna o card clicável (drill-down). Sem isto, renderiza como div estático. */
  onClick?: () => void
  /** Destaca o card como filtro ativo (borda + ring no accent). */
  active?: boolean
  /** Elemento ao lado do rótulo (ex.: ícone de ajuda). Só em card SEM onClick (botão dentro de botão é inválido). */
  ajuda?: ReactNode
}

const accentColors = {
  primary: 'var(--ds-primary)',
  success: 'var(--ds-success)',
  warning: 'var(--ds-warning)',
  danger:  'var(--ds-danger)',
  info:    'var(--ds-info)',
  // Acento sem hue — barra visível sem cor, pra KPI decorativo (padrão de cores do sistema).
  neutral: 'var(--ds-text-4)',
}

const trendColors: Record<TrendDirection, string> = {
  up:      'var(--ds-success)',
  down:    'var(--ds-danger)',
  neutral: 'var(--ds-text-3)',
}

const trendArrows: Record<TrendDirection, string> = {
  up:      '\u2191',
  down:    '\u2193',
  neutral: '\u2192',
}

export function DsStatCard({
  label,
  value,
  sub,
  icon,
  trend,
  accent = 'primary',
  className,
  onClick,
  active = false,
  ajuda,
}: DsStatCardProps) {
  const clickable = !!onClick
  const Comp = clickable ? 'button' : 'div'
  return (
    <Comp
      type={clickable ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={clickable ? active : undefined}
      className={cn(
        'rounded-xl border p-4 flex flex-col gap-2 w-full text-left',
        'bg-[var(--ds-surface)]',
        'transition-colors duration-150',
        clickable &&
          'cursor-pointer hover:bg-[var(--ds-surface-2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)]',
        className,
      )}
      style={{
        borderColor: active ? accentColors[accent] : 'var(--ds-border)',
        boxShadow: active ? `inset 0 0 0 1px ${accentColors[accent]}` : undefined,
      }}
    >
      <div className="flex items-center justify-between">
        <span
          className="inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wider"
          style={{ color: 'var(--ds-text-3)' }}
        >
          {label}
          {!clickable && ajuda}
        </span>
        {icon && (
          <span style={{ color: accentColors[accent] }} className="opacity-70">
            {icon}
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span
          className="text-2xl font-semibold tracking-tight"
          style={{ color: 'var(--ds-text)' }}
        >
          {value}
        </span>
        {sub && (
          <span className="text-xs" style={{ color: 'var(--ds-text-3)' }}>
            {sub}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between mt-1">
        <div
          className="h-0.5 w-8 rounded-full"
          style={{ background: accentColors[accent] }}
        />
        {trend && (
          <span
            className="text-xs font-medium flex items-center gap-1"
            style={{ color: trendColors[trend.direction] }}
          >
            <span>{trendArrows[trend.direction]}</span>
            <span>{trend.value}</span>
            {trend.label && (
              <span style={{ color: 'var(--ds-text-3)' }}>{trend.label}</span>
            )}
          </span>
        )}
      </div>
    </Comp>
  )
}
