'use client'

/**
 * Usuários e papéis, sobre a Grade. Papel e bloqueio mudam só pelas funções do banco
 * (admin_definir_papel / admin_definir_ativo): conferem se quem pede é administrador e
 * impedem ficar sem administrador. Convidar pessoas novas exige a chave de serviço do
 * backend e fica como extensão do projeto (hoje: cadastro pela tela de login).
 */
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/auth-context'
import { coluna } from '@/components/shared/grade-cadastro/coluna'
import { dataBr, texto } from '@/components/shared/grade-cadastro/formatar'
import { GradeCadastro } from '@/components/shared/grade-cadastro/GradeCadastro'
import type { GradeAcoes, GradeConfig } from '@/components/shared/grade-cadastro/tipos'
import { DsBadge } from '@/components/ds/data/ds-badge'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { FormUsuario } from './FormUsuario'

export interface Usuario {
  id: string
  email: string
  nome: string | null
  papel: string
  ativo: boolean
  created_at: string
}
interface Papel { codigo: string; rotulo: string }

const ATIVO = [{ value: 'true', label: 'Ativo' }, { value: 'false', label: 'Bloqueado' }]

function montarConfig(papeis: Papel[]): GradeConfig<Usuario> {
  const rotuloPapel = (c: string) => papeis.find((p) => p.codigo === c)?.rotulo ?? c
  const opcoesPapel = papeis.map((p) => ({ value: p.codigo, label: p.rotulo }))
  return {
    entidade: 'usuarios',
    titulo: 'Usuários',
    singular: 'usuário',
    fonteLeitura: 'usuarios',
    select: 'id,email,nome,papel,ativo,created_at',
    idDe: (l) => l.id,
    nomeDe: (l) => l.nome || l.email,
    buscaCampos: ['nome', 'email'],
    ordemPadrao: { col: 'email', dir: 'asc' },
    colunas: [
      coluna<Usuario>('nome', 'Nome', 200, (l) => texto(l.nome), { ordenarPor: 'nome' }),
      coluna<Usuario>('email', 'E-mail', 260, (l) => l.email, { ordenarPor: 'email' }),
      coluna<Usuario>('papel', 'Papel', 150, (l) => rotuloPapel(l.papel), { ordenarPor: 'papel' }),
      coluna<Usuario>('ativo', 'Situação', 120, (l) => (l.ativo ? 'Ativo' : 'Bloqueado'), {
        ordenarPor: 'ativo',
        render: (l) => <DsBadge variant={l.ativo ? 'success' : 'muted'} size="sm">{l.ativo ? 'Ativo' : 'Bloqueado'}</DsBadge>,
      }),
      coluna<Usuario>('created_at', 'Cadastro', 120, (l) => dataBr(l.created_at), { ordenarPor: 'created_at', mono: true, oculta: true }),
    ],
    filtros: [
      { id: 'papel', label: 'Papel', campo: 'papel', tipo: 'opcoes', opcoes: opcoesPapel },
      { id: 'ativo', label: 'Situação', campo: 'ativo', tipo: 'opcoes', opcoes: ATIVO },
    ],
  }
}

export function GradeUsuarios() {
  const { user, perfil, carregando } = useAuth()
  const { data: papeis, error } = useQuery({
    queryKey: ['papeis'],
    enabled: perfil?.papel === 'admin',
    queryFn: async () => {
      const { data, error } = await getClient().from('papeis').select('codigo,rotulo').order('rotulo')
      if (error) throw new Error(error.message)
      return (data ?? []) as Papel[]
    },
  })
  const config = useMemo(() => (papeis ? montarConfig(papeis) : null), [papeis])
  const acoes = useMemo<GradeAcoes<Usuario>>(() => {
    const rpc = async (fn: string, args: Record<string, unknown>) => {
      const { error } = await getClient().rpc(fn, args)
      if (error) throw new Error(error.message)
    }
    return {
      novo: { tipo: 'indisponivel', motivo: 'Novas pessoas se cadastram pela tela de login.' },
      editar: { tipo: 'dialogo', pode: () => true, render: (linha, fechar) => <FormUsuario usuario={linha} onFechar={fechar} /> },
      excluir: { tipo: 'indisponivel', motivo: 'Para tirar o acesso, bloqueie o usuário.' },
      lote: {
        campos: [
          { id: 'papel', label: 'Papel', opcoes: (papeis ?? []).map((p) => ({ value: p.codigo, label: p.rotulo })), aceita: (l, v) => (l.papel === v ? 'já tem esse papel' : true) },
          { id: 'ativo', label: 'Situação', opcoes: ATIVO, aceita: (l, v) => (String(l.ativo) === v ? 'já está assim' : l.id === user?.id && v === 'false' ? 'você não pode bloquear a si mesmo' : true) },
        ],
        aplicar: (linha, campo, valor) =>
          campo === 'papel'
            ? rpc('admin_definir_papel', { p_usuario: linha.id, p_papel: valor })
            : rpc('admin_definir_ativo', { p_usuario: linha.id, p_ativo: valor === 'true' }),
      },
    }
  }, [papeis, user?.id])

  if (carregando) return null
  if (perfil?.papel !== 'admin') return <DsAlert variant="warning">Esta tela é só para administradores.</DsAlert>
  if (error) return <DsAlert variant="danger">Não foi possível carregar os papéis.</DsAlert>
  if (!config) return null
  return <GradeCadastro config={config} acoes={acoes} subtitulo="Só administradores acessam esta tela." />
}
