'use client'

/** Lixeira (todas as entidades do catálogo), sobre a Grade. Restaurar: quem pode «excluir» no módulo. Apagar de vez: só administrador. */
import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArchiveRestore } from 'lucide-react'
import { toast } from 'sonner'
import { coluna } from '@/components/shared/grade-cadastro/coluna'
import { dataHoraBr, texto } from '@/components/shared/grade-cadastro/formatar'
import { GradeCadastro } from '@/components/shared/grade-cadastro/GradeCadastro'
import type { GradeAcoes, GradeConfig } from '@/components/shared/grade-cadastro/tipos'
import { DsAlert } from '@/components/ds/feedback/ds-alert'
import { GRADE_KEYS } from '@/hooks/use-grade-cadastro'
import { useAuth } from '@/lib/auth/auth-context'
import { getClient } from '@/lib/supabase/client'

export interface ItemLixeira {
  id: string
  tabela: string
  registro_id: string
  nome: string | null
  motivo: string | null
  excluido_em: string
}
interface Catalogo { tabela: string; rotulo: string }

export function GradeLixeira() {
  const { perfil } = useAuth()
  const admin = perfil?.papel === 'admin'
  const qc = useQueryClient()
  const { data: catalogo, error } = useQuery({
    queryKey: ['lixeira-catalogo'],
    enabled: !!perfil,
    queryFn: async () => {
      const { data, error } = await getClient().from('lixeira_catalogo').select('tabela,rotulo').order('rotulo')
      if (error) throw new Error(error.message)
      return (data ?? []) as Catalogo[]
    },
  })

  const config = useMemo<GradeConfig<ItemLixeira> | null>(() => {
    if (!catalogo) return null
    const rotulo = (t: string) => catalogo.find((c) => c.tabela === t)?.rotulo ?? t
    return {
      entidade: 'lixeira',
      titulo: 'Lixeira',
      singular: 'registro',
      fonteLeitura: 'lixeira',
      select: 'id,tabela,registro_id,nome,motivo,excluido_em',
      idDe: (l) => l.id,
      nomeDe: (l) => l.nome ?? l.registro_id,
      buscaCampos: ['nome', 'motivo'],
      ordemPadrao: { col: 'excluido_em', dir: 'desc' },
      colunas: [
        coluna<ItemLixeira>('nome', 'Nome', 240, (l) => texto(l.nome), { ordenarPor: 'nome' }),
        coluna<ItemLixeira>('tabela', 'Tipo', 140, (l) => rotulo(l.tabela), { ordenarPor: 'tabela' }),
        coluna<ItemLixeira>('motivo', 'Motivo', 240, (l) => texto(l.motivo)),
        coluna<ItemLixeira>('excluido_em', 'Excluído em', 160, (l) => dataHoraBr(l.excluido_em), { ordenarPor: 'excluido_em', mono: true }),
      ],
      filtros: [{ id: 'tipo', label: 'Tipo', campo: 'tabela', tipo: 'opcoes', opcoes: catalogo.map((c) => ({ value: c.tabela, label: c.rotulo })) }],
    }
  }, [catalogo])

  const acoes = useMemo<GradeAcoes<ItemLixeira>>(() => {
    const rpc = async (fn: string, l: ItemLixeira) => {
      const { error } = await getClient().rpc(fn, { p_tabela: l.tabela, p_id: l.registro_id })
      if (error) throw new Error(error.message)
    }
    return {
      novo: { tipo: 'indisponivel', motivo: 'Itens chegam aqui ao serem excluídos nas telas de cadastro.' },
      editar: { tipo: 'indisponivel', motivo: 'Restaure o registro para editá-lo.' },
      acoesLinha: [{
        id: 'restaurar', icone: ArchiveRestore, rotulo: (l) => `Restaurar ${l.nome ?? ''}`, pode: () => true,
        onClick: (l) => { rpc('fn_lixeira_restaurar', l).then(() => { toast.success('Restaurado.'); return qc.invalidateQueries({ queryKey: GRADE_KEYS.entidade('lixeira') }) }).catch((e: Error) => toast.error(e.message)) },
      }],
      excluir: {
        tipo: 'disponivel',
        pode: () => admin || 'Só administrador apaga de vez.',
        excluirUm: (l) => rpc('fn_lixeira_apagar_de_vez', l),
        textos: { verbo: 'Apagar de vez', descricao: 'Isto NÃO pode ser desfeito.', feito: 'apagado(s) de vez', confirmacaoDigitada: 'APAGAR' },
      },
    }
  }, [admin, qc])

  if (error) return <DsAlert variant="danger">Não foi possível carregar a lixeira.</DsAlert>
  if (!config) return null
  return <GradeCadastro config={config} acoes={acoes} subtitulo="Registros excluídos. Restaure ou, sendo administrador, apague de vez." />
}
