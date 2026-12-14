'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { log } from '@/lib/log'

export interface Perfil {
  id: string
  email: string
  nome: string | null
  papel: string
  ativo: boolean
}

interface AuthContextValue {
  /** Usuário do login (null = anônimo). */
  user: User | null
  /** Perfil em public.usuarios (nome, papel). */
  perfil: Perfil | null
  /** true enquanto descobre se há sessão. */
  carregando: boolean
  entrar: (email: string, senha: string) => Promise<string | null>
  cadastrar: (email: string, senha: string, nome?: string) => Promise<{ erro: string | null; precisaConfirmar: boolean }>
  esqueciSenha: (email: string) => Promise<string | null>
  definirNovaSenha: (senha: string) => Promise<string | null>
  sair: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}

/** Traduz erros do servidor de login para mensagens que o usuário entende. */
export function mensagemDeErro(msg: string | undefined): string {
  const m = (msg ?? '').toLowerCase()
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos.'
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar (veja a caixa de entrada).'
  if (m.includes('already registered')) return 'Este e-mail já tem cadastro. Use «Entrar» ou «Esqueci a senha».'
  if (m.includes('password') && m.includes('characters')) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Aguarde um pouco e tente de novo.'
  return 'Não foi possível concluir. Tente novamente.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // O cliente só nasce no navegador, dentro de efeitos/ações (assim o build não exige as variáveis do backend).
  const ref = useRef<ReturnType<typeof createClient> | null>(null)
  const getSb = useCallback(() => (ref.current ??= createClient()), [])
  const [user, setUser] = useState<User | null>(null)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    const { data } = getSb().auth.onAuthStateChange((_evento, sessao) => {
      setUser(sessao?.user ?? null)
      if (!sessao) setPerfil(null)
      setCarregando(false)
    })
    return () => data.subscription.unsubscribe()
  }, [getSb])

  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let cancelado = false
    getSb()
      .from('usuarios')
      .select('id, email, nome, papel, ativo')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelado) return
        if (error) log.warn('auth', 'falha ao carregar o perfil', { code: error.code })
        setPerfil((data as Perfil | null) ?? null)
      })
    return () => { cancelado = true }
  }, [getSb, userId])

  const entrar = useCallback(async (email: string, senha: string) => {
    const { error } = await getSb().auth.signInWithPassword({ email, password: senha })
    return error ? mensagemDeErro(error.message) : null
  }, [getSb])

  const cadastrar = useCallback(async (email: string, senha: string, nome?: string) => {
    const { data, error } = await getSb().auth.signUp({
      email,
      password: senha,
      options: {
        data: nome ? { nome } : {},
        emailRedirectTo: `${window.location.origin}/api/auth/callback?proximo=/inicio`,
      },
    })
    if (error) return { erro: mensagemDeErro(error.message), precisaConfirmar: false }
    // Sem sessão = o servidor exige confirmar o e-mail antes.
    return { erro: null, precisaConfirmar: !data.session }
  }, [getSb])

  const esqueciSenha = useCallback(async (email: string) => {
    const { error } = await getSb().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/api/auth/callback?proximo=/redefinir-senha`,
    })
    // Não revela se o e-mail existe: só erros de limite/rede aparecem.
    return error && /rate|many/i.test(error.message) ? mensagemDeErro(error.message) : null
  }, [getSb])

  const definirNovaSenha = useCallback(async (senha: string) => {
    const { error } = await getSb().auth.updateUser({ password: senha })
    return error ? mensagemDeErro(error.message) : null
  }, [getSb])

  const sair = useCallback(async () => {
    await getSb().auth.signOut()
    // recarga completa de propósito: o proxy precisa ver o cookie já sem sessão
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = '/login'
  }, [getSb])

  const valor = useMemo(
    () => ({ user, perfil, carregando, entrar, cadastrar, esqueciSenha, definirNovaSenha, sair }),
    [user, perfil, carregando, entrar, cadastrar, esqueciSenha, definirNovaSenha, sair],
  )
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
