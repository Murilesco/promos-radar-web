'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { usePermissoes } from '@/hooks/use-permissoes'
import { useAuth } from '@/lib/auth/auth-context'
import { MENU } from '@/lib/nav-config'
import { cn } from '@/lib/utils'

export function NavLinks() {
  const pathname = usePathname()
  const { pode } = usePermissoes()
  const { user } = useAuth()
  return (
    <nav aria-label="Principal" className="flex flex-wrap gap-1">
      {MENU.filter((m) => (user ? !m.modulo || pode(m.modulo, 'ver') : m.publico)).map((m) => {
        const ativo = m.href === '/' ? pathname === '/' || pathname.startsWith('/produto/') : pathname === m.href || pathname.startsWith(`${m.href}/`)
        return (
          <Link key={m.href} href={m.href} aria-current={ativo ? 'page' : undefined}
            className={cn('rounded-md px-3 py-1.5 text-sm transition-colors', ativo ? 'bg-[var(--ds-primary-dim)] text-[var(--ds-primary)]' : 'text-[var(--ds-text-2)] hover:bg-[var(--ds-surface-2)] hover:text-[var(--ds-text)]')}>
            {m.rotulo}
          </Link>
        )
      })}
    </nav>
  )
}
