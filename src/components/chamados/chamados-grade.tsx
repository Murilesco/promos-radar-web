'use client'

/**
 * Tela «Chamados» na Grade de cadastros. Cada pessoa vê os próprios chamados; quem tem «editar» no módulo
 * chamados também vê os de todos e responde (status + resposta). Chamado nasce pelo botão do canto de cada
 * página (BotaoChamado), por isso «novo» e «excluir» ficam indisponíveis. Guia: docs/guias/chamados.md
 */
import { useMemo } from 'react'
import { usePermissoes } from '@/hooks/use-permissoes'
import { getClient } from '@/lib/supabase/client'
import { STATUS_CHAMADO, TIPOS_CHAMADO, type StatusChamado, type TipoChamado } from '@/lib/chamados'
import { coluna } from '@/components/shared/grade-cadastro/coluna'
import { dataBr, opcoesDe, rotulo, texto } from '@/components/shared/grade-cadastro/formatar'
import { GradeCadastro } from '@/components/shared/grade-cadastro/GradeCadastro'
import type { GradeAcoes, GradeConfig } from '@/components/shared/grade-cadastro/tipos'
import { DsBadge } from '@/components/ds/data/ds-badge'
import { FormResposta } from './FormResposta'

export interface Chamado {
  id: string
  tipo: TipoChamado
  descricao: string
  pagina: string
  contexto: Record<string, unknown>
  status: StatusChamado
  resposta: string | null
  created_at: string
}

const VARIANTE_STATUS: Record<StatusChamado, 'info' | 'warning' | 'success' | 'muted'> = {
  aberto: 'info',
  em_andamento: 'warning',
  resolvido: 'success',
  descartado: 'muted',
}

const resumo = (s: string) => (s.length > 90 ? `${s.slice(0, 90)}…` : s)

export const chamadosConfig: GradeConfig<Chamado> = {
  entidade: 'chamados',
  titulo: 'Chamados',
  singular: 'chamado',
  fonteLeitura: 'chamados',
  select: 'id,tipo,descricao,pagina,contexto,status,resposta,created_at',
  idDe: (l) => l.id,
  nomeDe: (l) => resumo(l.descricao),
  buscaCampos: ['descricao', 'pagina', 'resposta'],
  ordemPadrao: { col: 'created_at', dir: 'desc' },
  colunas: [
    coluna<Chamado>('created_at', 'Aberto em', 120, (l) => dataBr(l.created_at), { ordenarPor: 'created_at', mono: true }),
    coluna<Chamado>('tipo', 'Tipo', 110, (l) => rotulo(TIPOS_CHAMADO, l.tipo), { ordenarPor: 'tipo' }),
    coluna<Chamado>('descricao', 'O que aconteceu', 340, (l) => resumo(l.descricao)),
    coluna<Chamado>('pagina', 'Página', 200, (l) => l.pagina, { ordenarPor: 'pagina', mono: true }),
    coluna<Chamado>('status', 'Status', 140, (l) => rotulo(STATUS_CHAMADO, l.status), {
      ordenarPor: 'status',
      render: (l) => <DsBadge variant={VARIANTE_STATUS[l.status]} size="sm">{rotulo(STATUS_CHAMADO, l.status)}</DsBadge>,
    }),
  ],
  camposAvancados: [
    { id: 'descricao', label: 'Texto', campo: 'descricao', tipo: 'texto' },
    { id: 'pagina', label: 'Página', campo: 'pagina', tipo: 'texto' },
    { id: 'tipo', label: 'Tipo', campo: 'tipo', tipo: 'opcoes', opcoes: opcoesDe(TIPOS_CHAMADO) },
    { id: 'status', label: 'Status', campo: 'status', tipo: 'opcoes', opcoes: opcoesDe(STATUS_CHAMADO) },
    { id: 'criado', label: 'Aberto em', campo: 'created_at', tipo: 'data' },
  ],
  filtros: [
    { id: 'status', label: 'Status', campo: 'status', tipo: 'opcoes', opcoes: opcoesDe(STATUS_CHAMADO) },
    { id: 'tipo', label: 'Tipo', campo: 'tipo', tipo: 'opcoes', opcoes: opcoesDe(TIPOS_CHAMADO) },
    { id: 'criado', label: 'Aberto desde', campo: 'created_at', tipo: 'aPartirDe' },
  ],
}

export function GradeChamados() {
  const { pode } = usePermissoes()
  const podeAtender = pode('chamados', 'editar')
  const acoes = useMemo<GradeAcoes<Chamado>>(() => {
    return {
      novo: { tipo: 'indisponivel', motivo: 'Chamado é aberto pelo botão «Chamado», no canto de qualquer página.' },
      editar: podeAtender
        ? { tipo: 'dialogo', pode: () => true, render: (linha, fechar) => <FormResposta chamado={linha} onFechar={fechar} /> }
        : { tipo: 'indisponivel', motivo: 'Só quem atende chamados pode responder.' },
      excluir: { tipo: 'indisponivel', motivo: 'Chamados não são apagados: ficam como histórico.' },
      detalhes: {
        render: (l) => (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-[var(--ds-text-3)]">Tipo</dt><dd>{rotulo(TIPOS_CHAMADO, l.tipo)}</dd>
            <dt className="text-[var(--ds-text-3)]">Página</dt><dd className="font-mono break-all">{l.pagina}</dd>
            <dt className="text-[var(--ds-text-3)]">Texto</dt><dd className="whitespace-pre-wrap break-words">{l.descricao}</dd>
            <dt className="text-[var(--ds-text-3)]">Tela</dt>
            <dd>{typeof l.contexto.largura === 'number' ? `${l.contexto.largura} × ${String(l.contexto.altura ?? '?')}` : '—'}</dd>
            <dt className="text-[var(--ds-text-3)]">Navegador</dt><dd className="break-words">{texto(l.contexto.navegador as string | undefined)}</dd>
            <dt className="text-[var(--ds-text-3)]">Versão</dt><dd>{texto(l.contexto.versao as string | undefined)}</dd>
            <dt className="text-[var(--ds-text-3)]">Resposta</dt><dd className="whitespace-pre-wrap break-words">{texto(l.resposta)}</dd>
          </dl>
        ),
      },
      lote: podeAtender
        ? {
            campos: [{ id: 'status', label: 'Status', opcoes: opcoesDe(STATUS_CHAMADO), aceita: (l, v) => (l.status === v ? 'já está assim' : true) }],
            aplicar: async (linha, campo, valor) => {
              const { error } = await getClient().from('chamados').update({ [campo]: valor }).eq('id', linha.id)
              if (error) throw new Error(error.message)
            },
          }
        : undefined,
    }
  }, [podeAtender])
  return (
    <GradeCadastro
      config={chamadosConfig}
      acoes={acoes}
      subtitulo={podeAtender ? 'Todos os chamados. Use «Editar» para responder.' : 'Os chamados que você abriu e as respostas.'}
    />
  )
}
