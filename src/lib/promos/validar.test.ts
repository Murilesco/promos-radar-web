import { describe, expect, it } from 'vitest'
import { MAX_IDS, lerIds } from './validar'

describe('lerIds', () => {
  it('aceita inteiros positivos e tira repetidos', () => expect(lerIds([3, 1, 3])).toEqual([3, 1]))
  it('recusa vazio, não-lista e acima do limite', () => {
    expect(lerIds([])).toBeNull()
    expect(lerIds('1,2')).toBeNull()
    expect(lerIds(Array.from({ length: MAX_IDS + 1 }, (_, i) => i + 1))).toBeNull()
  })
  it('recusa id que não é inteiro positivo', () => {
    expect(lerIds([1, '2'])).toBeNull()
    expect(lerIds([1, 0])).toBeNull()
    expect(lerIds([1.5])).toBeNull()
  })
})
