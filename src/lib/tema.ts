/** Lógica pura do tema (testável sem navegador). */
export type Tema = 'claro' | 'escuro'

export const TEMAS: { valor: Tema; rotulo: string; previa: string }[] = [
  { valor: 'claro', rotulo: 'Claro', previa: '#ffffff' },
  { valor: 'escuro', rotulo: 'Escuro', previa: '#0b1220' },
]

export const TEMA_PADRAO: Tema = 'claro'

/** Chave do localStorage: uma por app, para vários apps no mesmo domínio/localhost não se misturarem. */
export const chaveDoTema = (slug: string): string => `${slug}-tema`

export function temaValido(v: unknown): v is Tema {
  return TEMAS.some((t) => t.valor === v)
}

/** Script que roda ANTES da tela aparecer, para não piscar o tema errado. */
export function scriptTemaInicial(slug: string): string {
  const chave = JSON.stringify(chaveDoTema(slug))
  return `(function(){try{var t=localStorage.getItem(${chave});if(t!=='claro'&&t!=='escuro')t=${JSON.stringify(TEMA_PADRAO)};var h=document.documentElement;h.setAttribute('data-theme',t);h.classList.toggle('dark',t==='escuro');}catch(e){}})();`
}
