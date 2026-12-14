import { describe, expect, it } from 'vitest'
import { chaveDoTema, scriptTemaInicial, temaValido, TEMAS, TEMA_PADRAO } from './tema'

describe('tema', () => {
  it('o tema padrão é um dos temas existentes', () => {
    expect(TEMAS.map((t) => t.valor)).toContain(TEMA_PADRAO)
  })
  it('só aceita temas conhecidos', () => {
    expect(temaValido('claro')).toBe(true)
    expect(temaValido('escuro')).toBe(true)
    expect(temaValido('roxo')).toBe(false)
    expect(temaValido(null)).toBe(false)
  })
  it('a chave do armazenamento usa o slug do app', () => {
    expect(chaveDoTema('padaria')).toBe('padaria-tema')
  })
  it('o script inicial é JavaScript válido e usa a chave do app', () => {
    const js = scriptTemaInicial('padaria')
    expect(() => new Function(js)).not.toThrow()
    expect(js).toContain('padaria-tema')
  })
})
