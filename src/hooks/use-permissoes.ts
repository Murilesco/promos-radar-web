'use client'

import { useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/lib/auth/auth-context'
import { podeFazer, type Acao, type LinhaPermissao } from '@/lib/auth/permissoes'
import { getClient } from '@/lib/supabase/client'

/** Permissões do papel de quem está logado. `pode(modulo, acao)` espelha a regra do banco (o banco é quem decide de verdade). */
export function usePermissoes() {
  const { perfil } = useAuth()
  const q = useQuery({
    queryKey: ['permissoes', perfil?.papel],
    enabled: !!perfil && perfil.papel !== 'admin',
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await getClient().from('permissoes').select('papel,modulo,acao')
      if (error) throw new Error(error.message)
      return (data ?? []) as LinhaPermissao[]
    },
  })
  const papel = perfil?.papel
  const dados = q.data
  const pode = useCallback((modulo: string, acao: Acao) => podeFazer(papel, dados ?? [], modulo, acao), [papel, dados])
  const pronto = !!perfil && (perfil.papel === 'admin' || q.isSuccess)
  return { pronto, pode }
}
