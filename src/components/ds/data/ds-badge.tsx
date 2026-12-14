import { cn } from '@/lib/utils'

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'muted'

interface DsBadgeProps {
  children: React.ReactNode
  variant?: BadgeVariant
  size?: 'sm' | 'md'
  dot?: boolean
  className?: string
  /**
   * Texto com contraste AA no tema claro (tokens `--ds-*-text`; no tema escuro são
   * apelidos da cor base). Opcional — sem ele, o selo fica como sempre foi.
   */
  textoAA?: boolean
}

// Cor de texto AA por variante (só com `textoAA`). `default` não tem token
// próprio de texto — mantém a cor base.
const corTextoAA: Partial<Record<BadgeVariant, string>> = {
  success: 'var(--ds-success-text)',
  warning: 'var(--ds-warning-text)',
  danger:  'var(--ds-danger-text)',
  info:    'var(--ds-info-text)',
  muted:   'var(--ds-text-2)',
}

const variantStyles: Record<BadgeVariant, React.CSSProperties> = {
  default: { background: 'var(--ds-primary-dim)', color: 'var(--ds-primary)',  border: '0.5px solid var(--ds-primary-ring)' },
  success: { background: 'var(--ds-success-dim)', color: 'var(--ds-success)',  border: '0.5px solid color-mix(in srgb, var(--ds-success) 30%, transparent)' },
  warning: { background: 'var(--ds-warning-dim)', color: 'var(--ds-warning)',  border: '0.5px solid color-mix(in srgb, var(--ds-warning) 30%, transparent)' },
  danger:  { background: 'var(--ds-danger-dim)',  color: 'var(--ds-danger)',   border: '0.5px solid color-mix(in srgb, var(--ds-danger) 30%, transparent)' },
  info:    { background: 'var(--ds-info-dim)',    color: 'var(--ds-info)',     border: '0.5px solid color-mix(in srgb, var(--ds-info) 30%, transparent)' },
  muted:   { background: 'var(--ds-surface-3)',   color: 'var(--ds-text-3)',   border: '0.5px solid var(--ds-border)' },
}

export function DsBadge({
  children,
  variant = 'default',
  size = 'md',
  dot = false,
  className,
  textoAA = false,
}: DsBadgeProps) {
  const estilo =
    textoAA && corTextoAA[variant]
      ? { ...variantStyles[variant], color: corTextoAA[variant] }
      : variantStyles[variant]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-medium rounded-full',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
        className,
      )}
      style={estilo}
    >
      {dot && (
        <span
          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
          style={{ background: variantStyles[variant].color as string }}
        />
      )}
      {children}
    </span>
  )
}
