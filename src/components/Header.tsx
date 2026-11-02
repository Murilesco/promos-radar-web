'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useUser } from '@/hooks/useUser'
import { createClient } from '@/lib/supabase/client'

export function Header() {
  const { user, carregando } = useUser()
  const router = useRouter()

  async function fazerLogin() {
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }

  async function fazerLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.refresh()
  }

  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-[#e8e5e0] shadow-sm">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg hover:opacity-80 transition-opacity">
          <span className="text-[#00c853]">📡</span>
          <span className="text-[#333333]">Promos Radar</span>
        </Link>

        <nav className="flex items-center gap-4">
          {!carregando && (
            user ? (
              <>
                <Link
                  href="/alertas"
                  className="text-sm text-gray-600 hover:text-gray-900 transition-colors hidden sm:block"
                >
                  🔔 Meus Alertas
                </Link>
                <div className="w-8 h-8 rounded-full bg-[#00c853]/15 flex items-center justify-center text-sm font-semibold text-[#00a844] cursor-default">
                  {user.email?.[0].toUpperCase() ?? '?'}
                </div>
                <button
                  onClick={fazerLogout}
                  className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
                >
                  Sair
                </button>
              </>
            ) : (
              <button
                onClick={fazerLogin}
                className="flex items-center gap-2 px-4 py-1.5 rounded-full border border-gray-300 hover:border-[#00c853] hover:text-gray-900 text-sm text-gray-600 transition-all"
              >
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Entrar com Google
              </button>
            )
          )}
        </nav>
      </div>
    </header>
  )
}
