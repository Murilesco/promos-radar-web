import { describe, expect, it } from 'vitest'
import { deslocarColuna, moverColuna, ordemValida } from './colunas-ordem'

describe('colunas-ordem', () => {
  it('moverColuna toma o lugar do alvo', () => {
    expect(moverColuna(['a', 'b', 'c', 'd'], 'a', 'c')).toEqual(['b', 'c', 'a', 'd'])
    expect(moverColuna(['a', 'b', 'c', 'd'], 'd', 'b')).toEqual(['a', 'd', 'b', 'c'])
    expect(moverColuna(['a', 'b'], 'a', 'z')).toEqual(['a', 'b'])
  })
  it('deslocarColuna respeita as pontas', () => {
    expect(deslocarColuna(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(deslocarColuna(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c'])
    expect(deslocarColuna(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c'])
  })
  it('ordemValida descarta lixo e repetidos', () => {
    expect(ordemValida(['b', 'x', 'b', 'a', 7], ['a', 'b', 'c'])).toEqual(['b', 'a'])
    expect(ordemValida('nada', ['a'])).toEqual([])
  })
})
