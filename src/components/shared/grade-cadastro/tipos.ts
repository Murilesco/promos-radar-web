/**
 * Grade de cadastros — o contrato de configuração por entidade.
 *
 * Toda entidade nasce com a sua Grade (lista com busca, filtros, ordenação, paginação, colunas
 * escolhidas, exportar CSV, editar/excluir em lote). Cada entidade descreve AQUI o que a grade mostra
 * (`GradeConfig`) e, à parte, as ações que ela oferece (`GradeAcoes`). A grade nunca escreve no banco
 * sozinha: só chama o que a entidade entregar. Guia: docs/guias/grade-de-cadastros.md
 */
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { GradeCampoAvancado } from './busca-avancada'

/** Linha qualquer vinda do banco (a entidade declara o tipo real, ex.: interface Item). */
export type GradeLinha = object

export type SortDir = 'asc' | 'desc'

export interface GradeColuna<R> {
  id: string
  /** Nome no cabeçalho. */
  label: string
  /** Largura inicial em px. */
  width: number
  /** Aparece por padrão? (colunas ocultas entram pelo menu «Colunas»). */
  defaultVisible: boolean
  /** Texto da célula (também vai para o CSV). */
  texto: (linha: R) => string
  /** Desenho próprio da célula (selo etc.). Sem ele, mostra `texto`. */
  render?: (linha: R) => ReactNode
  /** Coluna do banco usada para ordenar no servidor. Sem ela, a coluna não ordena. */
  ordenarPor?: string
  /** Números alinhados à direita. */
  direita?: boolean
  /** Fonte monoespaçada (datas, códigos). */
  mono?: boolean
}

export interface GradeOpcao {
  value: string
  label: string
}

/** Filtro da barra da grade. `opcoes` = escolher de uma lista (igual); `texto` = contém; `aPartirDe` = data ≥ (AAAA-MM-DD). */
export interface GradeFiltro {
  id: string
  label: string
  /** Coluna do banco. */
  campo: string
  tipo: 'opcoes' | 'texto' | 'aPartirDe'
  opcoes?: GradeOpcao[]
  /** Valor já aplicado ao abrir a grade (a pessoa pode limpar). */
  valorInicial?: string
}

export interface GradeOrdem {
  col: string
  dir: SortDir
  /** Colunas seguintes da ordem (antes do desempate por id). */
  entao?: { col: string; dir: SortDir }[]
}

export interface GradeConfig<R> {
  /** Chave curta e estável (cache, layout salvo, endereço). */
  entidade: string
  /** Nome no título da tela («Itens»). */
  titulo: string
  /** Singular, para mensagens («item»). */
  singular: string
  /**
   * De ONDE a grade LÊ (tabela ou view segura). Separado de onde se escreve de propósito: entidades com
   * campo sensível leem de uma view que o esconde.
   */
  fonteLeitura: string
  /** Lista explícita de colunas do select — nunca `*`. */
  select: string
  idDe: (linha: R) => string
  nomeDe: (linha: R) => string
  /** Colunas do banco onde a busca rápida procura (contém, sem diferenciar maiúsculas). */
  buscaCampos: string[]
  ordemPadrao: GradeOrdem
  colunas: GradeColuna<R>[]
  filtros: GradeFiltro[]
  /** Campos da busca avançada (E/OU). Sem eles, o painel não aparece. */
  camposAvancados?: GradeCampoAvancado[]
  /** Colunas que precisam estar vazias (IS NULL) sempre — ex.: `deleted_at`, para a lixeira sumir da lista. */
  somenteVazios?: string[]
  /** Colunas do desempate da ordenação (padrão `id`). */
  desempate?: string | readonly string[]
}

/** Resultado de uma ação sobre um item. `true` = pode; texto = motivo de não poder. */
export type GradePode = true | string

export interface GradeCampoLote<R> {
  id: string
  label: string
  /** Lista de escolha (padrão) ou número inteiro digitado. */
  tipo?: 'opcoes' | 'numero'
  min?: number
  max?: number
  opcoes: GradeOpcao[]
  /** Este item aceita a mudança? Texto = motivo para pular. */
  aceita?: (linha: R, valor: string) => GradePode
}

/** Subitem: lista relacionada à linha (ex.: movimentações de um item). Abre numa janela com a aba «Ver» e, se houver, «Cadastrar». */
export interface GradeSubitem<R> {
  id: string
  rotulo: string
  icone: LucideIcon
  pode?: (linha: R) => GradePode
  ver: (linha: R) => ReactNode
  /** Formulário da aba «Cadastrar». Sem ele, a janela só tem «Ver». */
  cadastrar?: (linha: R, aoSalvar: () => void) => ReactNode
}

export interface GradeAcaoLinha<R> {
  id: string
  /** Dica e rótulo de acessibilidade, por linha. */
  rotulo: (linha: R) => string
  icone: LucideIcon
  /** `true` = habilitado; texto = motivo de estar indisponível (aparece na dica). */
  pode: (linha: R) => GradePode
  onClick: (linha: R) => void
}

/** O que o diálogo de excluir coleta e repassa. */
export interface GradeExtraExcluir {
  motivo?: string
}

/** Textos do «excluir» quando ele não apaga de vez (Lixeira) ou apaga com confirmação digitada. */
export interface GradeTextosExcluir {
  /** Verbo do botão e do título — «Mover para a lixeira», «Excluir de vez». */
  verbo: string
  descricao: string
  /** Fim do aviso de sucesso — «movido(s) para a Lixeira». */
  feito: string
  /** Campo Motivo opcional no diálogo. */
  pedirMotivo?: boolean
  /** Palavra que a pessoa digita para liberar o botão (ex.: «EXCLUIR»). */
  confirmacaoDigitada?: string
}

export interface GradeAcoes<R> {
  /** Ícones extras por linha, depois do «Editar». */
  acoesLinha?: GradeAcaoLinha<R>[]
  /** Aba de detalhes da linha (ícone de olho): mostra o que não cabe nas colunas. */
  detalhes?: { rotulo?: string; render: (linha: R) => ReactNode }
  subitens?: GradeSubitem<R>[]
  novo:
    | { tipo: 'dialogo'; render: (fechar: () => void) => ReactNode }
    | { tipo: 'indisponivel'; motivo: string }
  editar:
    | { tipo: 'dialogo'; pode: (linha: R) => GradePode; render: (linha: R, fechar: () => void) => ReactNode }
    | { tipo: 'indisponivel'; motivo: string }
  excluir:
    | {
        tipo: 'disponivel'
        pode: (linha: R) => GradePode
        /** Caminho canônico de excluir UM item (o lote chama um a um, em sequência). */
        excluirUm: (linha: R, extra?: GradeExtraExcluir) => Promise<void>
        textos?: GradeTextosExcluir
      }
    | { tipo: 'indisponivel'; motivo: string }
  /** Editar em lote: cada campo começa em «Não alterar» e só os preenchidos mudam. */
  lote?: {
    campos: GradeCampoLote<R>[]
    aplicar: (linha: R, campo: string, valor: string) => Promise<void>
  }
  /** Chamado depois de qualquer mudança em lote (invalidar caches uma vez só). */
  aposMudancaEmLote?: () => void
}
