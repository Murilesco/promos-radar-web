import { cn } from '@/lib/utils'

interface DsProgressBarProps {
  value: number
  max?: number
  /**
   * `auto` = semântica de CARGA (alto = perigo: ≥90% vermelho).
   * `progress` = semântica de PROGRESSO (alto = bom: baixo vermelho → alto verde).
   * Use `progress` em barras de "% concluído" — `auto` em "% ocupação/uso".
   */
  colorMode?: 'auto' | 'progress' | 'primary' | 'success' | 'warning' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  showValue?: boolean
  label?: string
  className?: string
}

function autoColor(pct: number): string {
  if (pct >= 90) return 'var(--ds-danger)'
  if (pct >= 70) return 'var(--ds-warning)'
  return 'var(--ds-success)'
}

// Progresso: orientação inversa da carga — pouco feito = vermelho, muito = verde.
function progressColor(pct: number): string {
  if (pct >= 67) return 'var(--ds-success)'
  if (pct >= 34) return 'var(--ds-warning)'
  return 'var(--ds-danger)'
}

const colorMap = {
  primary: 'var(--ds-primary)',
  success: 'var(--ds-success)',
  warning: 'var(--ds-warning)',
  danger:  'var(--ds-danger)',
}

const sizeMap = {
  sm: 'h-1',
  md: 'h-1.5',
  lg: 'h-2',
}

export function DsProgressBar({
  value,
  max = 100,
  colorMode = 'auto',
  size = 'md',
  showValue = false,
  label,
  className,
}: DsProgressBarProps) {
  const pct = Math.min(100, Math.max(0, Math.round((value / max) * 100)))
  const fillColor = colorMode === 'auto'
    ? autoColor(pct)
    : colorMode === 'progress'
      ? progressColor(pct)
      : colorMap[colorMode]

  return (
    <div className={cn('w-full', className)}>
      {(label || showValue) && (
        <div className="flex justify-between items-center mb-1">
          {label && (
            <span className="text-xs" style={{ color: 'var(--ds-text-3)' }}>{label}</span>
          )}
          {showValue && (
            <span className="text-xs font-medium" style={{ color: 'var(--ds-text-2)' }}>
              {pct}%
            </span>
          )}
        </div>
      )}
      <div
        className={cn('w-full rounded-full overflow-hidden', sizeMap[size])}
        style={{ background: 'var(--ds-surface-3)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{ width: `${pct}%`, background: fillColor }}
        />
      </div>
    </div>
  )
}
