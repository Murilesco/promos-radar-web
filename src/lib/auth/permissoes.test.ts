import { describe, expect, it } from 'vitest'
import { modulosOrfaos, podeFazer } from './permissoes'

const L = [{ papel: 'usuario', modulo: 'cadastros', acao: 'ver' }]
describe('podeFazer', () => {
  it('admin pode tudo', () => expect(podeFazer('admin', [], 'x', 'excluir')).toBe(true))
  it('outros só o concedido', () => {
    expect(podeFazer('usuario', L, 'cadastros', 'ver')).toBe(true)
    expect(podeFazer('usuario', L, 'cadastros', 'editar')).toBe(false)
    expect(podeFazer('usuario', L, 'usuarios', 'ver')).toBe(false)
  })
  it('sem papel não pode nada', () => expect(podeFazer(null, L, 'cadastros', 'ver')).toBe(false))
})
describe('modulosOrfaos', () => {
  it('lista os do código que faltam no banco', () => expect(modulosOrfaos(['a', 'b'], ['a'])).toEqual(['b']))
})
