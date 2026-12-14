import { describe, expect, it } from 'vitest'
import { clausulaEmColunas, clausulaPalavraInteira, palavrasDaBusca } from './busca'

describe('palavrasDaBusca', () => {
  it('quebra em palavras e descarta as de 1 letra', () => {
    expect(palavrasDaBusca('  air  fryer  e  mondial ')).toEqual(['air', 'fryer', 'mondial'])
  })
  it('tira os caracteres que mudariam o filtro do PostgREST', () => {
    // contraprova: sem a limpeza, «x,id.gt.0» viraria uma segunda condição no .or()
    expect(palavrasDaBusca('x,id.gt.0')).toEqual(['id', 'gt'])
    expect(palavrasDaBusca('a) or (b')).toEqual(['or'])
    expect(palavrasDaBusca('"iphone*" 15%')).toEqual(['iphone', '15'])
  })
  it('limita a 8 palavras', () => {
    expect(palavrasDaBusca('aa bb cc dd ee ff gg hh ii jj')).toHaveLength(8)
  })
  it('nenhuma palavra sobra de texto só com símbolos', () => {
    expect(palavrasDaBusca(',,,()**')).toEqual([])
  })
})

describe('cláusulas', () => {
  it('palavra em várias colunas', () => {
    expect(clausulaEmColunas('lg', ['nome_canonico', 'marca'])).toBe('nome_canonico.ilike.%lg%,marca.ilike.%lg%')
  })
  it('palavra inteira no anúncio', () => {
    expect(clausulaPalavraInteira('s25')).toBe('produto.ilike.% s25 %,produto.ilike.s25 %,produto.ilike.% s25,produto.ilike.s25')
  })
})
