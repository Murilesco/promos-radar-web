import type { GradeColuna } from './tipos'

/**
 * Atalho para declarar coluna da grade. `ordenarPor` liga a ordenação no servidor; por padrão a
 * coluna nasce visível — passe `oculta: true` para ela só aparecer pelo menu «Colunas».
 */
export function coluna<R>(
  id: string,
  label: string,
  width: number,
  texto: (l: R) => string,
  opts: Partial<Omit<GradeColuna<R>, 'id' | 'label' | 'width' | 'texto' | 'defaultVisible'>> & { oculta?: boolean } = {},
): GradeColuna<R> {
  const { oculta, ...resto } = opts
  return { id, label, width, defaultVisible: !oculta, texto, ...resto }
}
