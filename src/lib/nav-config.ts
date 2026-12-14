/**
 * Menu da área logada e lista de módulos do código. Módulo novo (ver docs/guias/novo-modulo.md):
 * 1) linha em `modulos` no banco (migration); 2) item aqui com `modulo`; 3) políticas com fn_tem_permissao.
 * O item só aparece para quem tem a permissão «ver» do módulo (administrador vê tudo).
 */
export interface ItemMenu {
  href: string
  rotulo: string
  /** Código do módulo em `modulos`. Sem módulo = visível a qualquer pessoa logada. */
  modulo?: string
  /** Aparece também para quem não entrou na conta. */
  publico?: boolean
}

export const MENU: ItemMenu[] = [
  { href: '/', rotulo: 'Produtos', publico: true },
  { href: '/alertas', rotulo: 'Meus alertas', publico: true }, // sem login, o proxy leva ao /login e volta
  { href: '/curadoria', rotulo: 'Curadoria', modulo: 'curadoria' },
  { href: '/administracao/usuarios', rotulo: 'Usuários', modulo: 'usuarios' },
  { href: '/administracao/permissoes', rotulo: 'Permissões', modulo: 'permissoes' },
  { href: '/chamados', rotulo: 'Chamados' }, // todo logado vê os próprios; o módulo «chamados» é só para atender
]

/** Módulos que existem no banco e no código mas não controlam um item do menu (a tela decide pela permissão). */
const MODULOS_SEM_ITEM_DE_MENU = ['chamados']

export const MODULOS_DO_CODIGO = [...new Set([...MENU.flatMap((m) => (m.modulo ? [m.modulo] : [])), ...MODULOS_SEM_ITEM_DE_MENU])]
