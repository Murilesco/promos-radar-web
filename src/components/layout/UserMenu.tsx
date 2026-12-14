'use client'

import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth/auth-context'

/** Quem está logado + botão Sair. */
export function UserMenu() {
  const { user, perfil, sair } = useAuth()
  if (!user) return null
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden text-[var(--ds-text-2)] sm:inline">{perfil?.nome || user.email}</span>
      <Button variant="outline" size="sm" onClick={sair}>
        <LogOut className="mr-1 h-4 w-4" /> Sair
      </Button>
    </div>
  )
}
