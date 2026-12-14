'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Radar } from 'lucide-react'
import { NavLinks } from '@/components/layout/NavLinks'
import { UserMenu } from '@/components/layout/UserMenu'
import { ThemeSwitcher } from '@/components/providers/ThemeSwitcher'
import { useAuth } from '@/lib/auth/auth-context'

/** Cabeçalho único das áreas pública e logada: nome, menu, tema e conta (ou «Entrar»). */
export function Cabecalho({ nome }: { nome: string }) {
  const { user, carregando } = useAuth()
  const pathname = usePathname()
  return (
    <header className="border-b border-[var(--ds-topbar-border)] bg-[var(--ds-topbar-bg)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" className="flex items-center gap-2 text-base font-semibold">
            <Radar aria-hidden className="h-5 w-5 text-[var(--ds-primary)]" /> {nome}
          </Link>
          <NavLinks />
        </div>
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          {user ? (
            <UserMenu />
          ) : (
            !carregando && (
              <Link
                href={`/login?proximo=${encodeURIComponent(pathname)}`}
                className="rounded-md bg-[var(--ds-primary)] px-3 py-1.5 text-sm font-medium text-[var(--ds-primary-fg)]"
              >
                Entrar
              </Link>
            )
          )}
        </div>
      </div>
    </header>
  )
}
