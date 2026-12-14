'use client'

import { useCallback } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { getClient } from '@/lib/supabase/client'
import { aplicarConsulta, chaveParametros, intervaloPagina, type ConsultaLike, type ParametrosGrade } from '@/components/shared/grade-cadastro/consulta'
import type { GradeConfig, GradeLinha } from '@/components/shared/grade-cadastro/tipos'

type Resposta = PromiseLike<{ data: unknown[] | null; error: { message: string } | null; count: number | null }>
type ConsultaReal = ConsultaLike & { range(de: number, ate: number): Resposta }

/** Máximo de linhas do «Exportar CSV» (a API também limita; acima disso, filtre). */
export const LIMITE_EXPORTAR = 5000

/** Chaves de cache da grade: `invalidarGrade(entidade)` refaz a lista depois de criar/editar/excluir. */
export const GRADE_KEYS = {
  todas: ['grade'] as const,
  entidade: (entidade: string) => ['grade', entidade] as const,
}

/** Lê uma página da grade (busca + filtros + ordem + paginação) com a RLS do usuário logado. */
export function useGradeCadastro<R extends GradeLinha>(cfg: GradeConfig<R>, params: ParametrosGrade) {
  const qc = useQueryClient()

  const consulta = useQuery({
    queryKey: [...GRADE_KEYS.entidade(cfg.entidade), chaveParametros(params)],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { de, ate } = intervaloPagina(params.pagina, params.tamanho)
      const base = getClient().from(cfg.fonteLeitura).select(cfg.select, { count: 'exact' }) as unknown as ConsultaReal
      const q = aplicarConsulta(base, cfg, params)
      const { data, error, count } = await q.range(de, ate)
      if (error) throw new Error(error.message)
      return { linhas: (data ?? []) as unknown as R[], total: count ?? 0 }
    },
  })

  /** Todas as linhas que casam com busca e filtros (até o limite), para o CSV. */
  const buscarTodas = useCallback(async (): Promise<R[]> => {
    const base = getClient().from(cfg.fonteLeitura).select(cfg.select) as unknown as ConsultaReal
    const q = aplicarConsulta(base, cfg, params)
    const { data, error } = await q.range(0, LIMITE_EXPORTAR - 1)
    if (error) throw new Error(error.message)
    return (data ?? []) as unknown as R[]
  }, [cfg, params])

  const invalidar = useCallback(() => qc.invalidateQueries({ queryKey: GRADE_KEYS.entidade(cfg.entidade) }), [qc, cfg.entidade])

  return { ...consulta, buscarTodas, invalidar }
}
