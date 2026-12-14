'use client'

import { Suspense, useState, type FormEvent } from 'react'
import { useSearchParams } from 'next/navigation'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth/auth-context'
import { caminhoInternoSeguro } from '@/lib/auth/rotas'
import { DEV_PERSONAS } from '@/lib/auth/dev-personas'
import { getClient } from '@/lib/supabase/client'

type Modo = 'entrar' | 'cadastrar' | 'esqueci'

const ERROS_DE_LINK: Record<string, string> = {
  link_invalido: 'O link está incompleto. Peça um novo.',
  link_expirado: 'O link expirou ou já foi usado. Peça um novo.',
}

function Formulario() {
  const { entrar, cadastrar, esqueciSenha } = useAuth()
  const params = useSearchParams()
  const [modo, setModo] = useState<Modo>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState(ERROS_DE_LINK[params.get('erro') ?? ''] ?? '')
  const [aviso, setAviso] = useState('')
  const proximo = caminhoInternoSeguro(params.get('proximo'))
  const devLigado = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true'

  const trocar = (m: Modo) => { setModo(m); setErro(''); setAviso('') }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro(''); setAviso(''); setEnviando(true)
    try {
      if (modo === 'entrar') {
        const msg = await entrar(email, senha)
        if (msg) setErro(msg)
        else window.location.assign(proximo) // recarrega para o proxy enxergar o cookie novo
      } else if (modo === 'cadastrar') {
        const r = await cadastrar(email, senha, nome.trim() || undefined)
        if (r.erro) setErro(r.erro)
        else if (r.precisaConfirmar) setAviso('Cadastro feito! Enviamos um e-mail para confirmar o endereço. Abra o link para entrar.')
        else window.location.assign(proximo)
      } else {
        const msg = await esqueciSenha(email)
        if (msg) setErro(msg)
        else setAviso('Se o e-mail tem cadastro, enviamos um link para criar uma nova senha.')
      }
    } finally {
      setEnviando(false)
    }
  }

  async function entrarComoPersona(persona: string) {
    setErro(''); setEnviando(true)
    const r = await fetch('/api/auth/dev-session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ persona }) })
    if (r.ok) window.location.assign(proximo)
    else { setErro(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'Falhou'); setEnviando(false) }
  }

  async function entrarComGoogle() {
    setErro(''); setEnviando(true)
    // /auth/callback é o endereço já liberado no Supabase e no Google; ele repassa para /api/auth/callback
    const { error } = await getClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?proximo=${encodeURIComponent(proximo)}` },
    })
    if (error) { setErro('Não foi possível abrir o login do Google. Tente de novo.'); setEnviando(false) }
  }

  const titulo = modo === 'entrar' ? 'Entrar' : modo === 'cadastrar' ? 'Criar conta' : 'Recuperar senha'
  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <h2 className="text-lg font-medium">{titulo}</h2>
      {erro && <DsAlert variant="danger">{erro}</DsAlert>}
      {aviso && <DsAlert variant="success">{aviso}</DsAlert>}
      {modo === 'cadastrar' && (
        <div className="space-y-1.5">
          <Label htmlFor="nome">Nome</Label>
          <Input id="nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="email">E-mail</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {modo !== 'esqueci' && (
        <div className="space-y-1.5">
          <Label htmlFor="senha">Senha</Label>
          <Input id="senha" type="password" autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} />
        </div>
      )}
      <Button type="submit" className="w-full" disabled={enviando}>
        {enviando ? 'Aguarde…' : titulo}
      </Button>
      {modo !== 'esqueci' && (
        <Button type="button" variant="outline" className="w-full" disabled={enviando} onClick={entrarComGoogle}>
          Entrar com Google
        </Button>
      )}
      <div className="flex flex-col gap-1 text-sm text-[var(--ds-text-2)]">
        {modo !== 'entrar' && <button type="button" className="text-left underline" onClick={() => trocar('entrar')}>Já tenho conta</button>}
        {modo === 'entrar' && <button type="button" className="text-left underline" onClick={() => trocar('cadastrar')}>Criar conta</button>}
        {modo === 'entrar' && <button type="button" className="text-left underline" onClick={() => trocar('esqueci')}>Esqueci a senha</button>}
      </div>
      {devLigado && (
        <div className="space-y-2 border-t border-[var(--ds-border)] pt-4">
          <p className="text-xs text-[var(--ds-text-3)]">Modo desenvolvimento — entrar sem senha:</p>
          <div className="flex flex-wrap gap-2">
            {DEV_PERSONAS.map((p) => (
              <Button key={p.chave} type="button" variant="outline" size="sm" disabled={enviando} onClick={() => entrarComoPersona(p.chave)}>
                {p.rotulo}
              </Button>
            ))}
          </div>
        </div>
      )}
    </form>
  )
}

export default function PaginaLogin() {
  return (
    <Suspense>
      <Formulario />
    </Suspense>
  )
}
