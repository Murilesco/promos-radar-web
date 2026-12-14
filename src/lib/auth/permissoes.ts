export type Acao = 'ver' | 'criar' | 'editar' | 'excluir'
export const ACOES: { id: Acao; rotulo: string }[] = [
  { id: 'ver', rotulo: 'Ver' }, { id: 'criar', rotulo: 'Criar' }, { id: 'editar', rotulo: 'Editar' }, { id: 'excluir', rotulo: 'Excluir' },
]

export interface LinhaPermissao { papel: string; modulo: string; acao: string }

/** Mesma regra do banco (fn_tem_permissao): administrador pode tudo; os outros, só o que está concedido. */
export function podeFazer(papel: string | null | undefined, linhas: LinhaPermissao[], modulo: string, acao: Acao): boolean {
  if (!papel) return false
  if (papel === 'admin') return true
  return linhas.some((l) => l.papel === papel && l.modulo === modulo && l.acao === acao)
}

/** Módulos que o código usa mas o banco não conhece (menu mostraria algo que ninguém consegue liberar). */
export function modulosOrfaos(doCodigo: string[], doBanco: string[]): string[] {
  return doCodigo.filter((m) => !doBanco.includes(m))
}
