'use client'

import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { GRADE_KEYS } from '@/hooks/use-grade-cadastro'
import { getClient } from '@/lib/supabase/client'
import type { Usuario } from './usuarios-grade'

/** Editar usuário: aqui só o nome (papel e situação são ações protegidas, na Grade). */
export function FormUsuario({ usuario, onFechar }: { usuario: Usuario; onFechar: () => void }) {
  const qc = useQueryClient()
  const [nome, setNome] = useState(usuario.nome ?? '')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const { error } = await getClient().from('usuarios').update({ nome: nome.trim() || null }).eq('id', usuario.id)
    setSalvando(false)
    if (error) return setErro('Não foi possível salvar.')
    toast.success('Usuário atualizado.')
    await qc.invalidateQueries({ queryKey: GRADE_KEYS.entidade('usuarios') })
    onFechar()
  }
  return (
    <form onSubmit={salvar} className="space-y-3">
      {erro && <p role="alert" className="text-sm text-[var(--ds-danger-text)]">{erro}</p>}
      <div className="space-y-1.5"><Label htmlFor="u-email">E-mail</Label><Input id="u-email" value={usuario.email} disabled /></div>
      <div className="space-y-1.5"><Label htmlFor="u-nome">Nome</Label><Input id="u-nome" value={nome} onChange={(e) => setNome(e.target.value)} /></div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>Cancelar</Button>
        <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
      </div>
    </form>
  )
}
