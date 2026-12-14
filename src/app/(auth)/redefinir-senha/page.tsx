'use client'

import { useState, type FormEvent } from 'react'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth/auth-context'

/** Destino do link «esqueci a senha»: o callback já criou a sessão; aqui a pessoa escolhe a senha nova. */
export default function RedefinirSenha() {
  const { definirNovaSenha, carregando, user } = useAuth()
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.')
    if (senha !== confirma) return setErro('As senhas não são iguais.')
    setEnviando(true)
    const msg = await definirNovaSenha(senha)
    if (msg) { setErro(msg); setEnviando(false); return }
    // recarga completa de propósito: o proxy precisa ver a sessão atualizada
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = '/inicio'
  }

  if (!carregando && !user) return <DsAlert variant="warning">Link inválido ou expirado. Volte ao login e peça um novo.</DsAlert>
  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <h2 className="text-lg font-medium">Nova senha</h2>
      {erro && <DsAlert variant="danger">{erro}</DsAlert>}
      <div className="space-y-1.5">
        <Label htmlFor="senha">Nova senha</Label>
        <Input id="senha" type="password" autoComplete="new-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirma">Repita a senha</Label>
        <Input id="confirma" type="password" autoComplete="new-password" required value={confirma} onChange={(e) => setConfirma(e.target.value)} />
      </div>
      <Button type="submit" className="w-full" disabled={enviando}>{enviando ? 'Aguarde…' : 'Salvar senha'}</Button>
    </form>
  )
}
