'use client'

import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

// Retorna o usuário logado (ou null) e flag de carregamento
export function useUser() {
  const [user, setUser] = useState<User | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    const supabase = createClient()

    // Pega sessão atual
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
      setCarregando(false)
    })

    // Atualiza ao fazer login / logout
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => setUser(session?.user ?? null)
    )

    return () => subscription.unsubscribe()
  }, [])

  return { user, carregando }
}
