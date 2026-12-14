'use client'

import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTema } from './ThemeProvider'

const ICONES = { claro: Sun, escuro: Moon } as const

/** Botão simples que alterna entre os temas. */
export function ThemeSwitcher({ className }: { className?: string }) {
  const { tema, setTema, temas } = useTema()
  const proximo = temas.find((t) => t.valor !== tema) ?? temas[0]
  const Icone = ICONES[tema]
  return (
    <button
      type="button"
      onClick={() => setTema(proximo.valor)}
      aria-label={`Trocar para o tema ${proximo.rotulo.toLowerCase()}`}
      className={cn(
        'inline-flex items-center gap-2 rounded-lg border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3 py-1.5 text-sm',
        'text-[var(--ds-text-2)] transition-colors hover:bg-[var(--ds-surface-2)] hover:text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary-ring)]',
        className,
      )}
    >
      <Icone className="h-4 w-4" />
      <span className="hidden sm:inline">{temas.find((t) => t.valor === tema)?.rotulo}</span>
    </button>
  )
}
