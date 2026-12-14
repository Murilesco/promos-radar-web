import { describe, expect, it } from 'vitest'
import { limparCaminho, montarContexto, validarDescricao } from './chamados'

describe('limparCaminho', () => {
  it('mantém caminho simples', () => {
    expect(limparCaminho('/cadastros/itens')).toBe('/cadastros/itens')
  })
  it('tira token, code, senha e access_token (qualquer caixa) e mantém o resto', () => {
    expect(limparCaminho('/x?pagina=2&token=abc&Code=1&senha=2&access_token=3&busca=a%20b')).toBe('/x?pagina=2&busca=a+b')
  })
  it('sem sobrar «?» quando só havia parâmetro sensível', () => {
    expect(limparCaminho('/redefinir-senha?code=123')).toBe('/redefinir-senha')
  })
  it('ignora a âncora, onde tokens também aparecem', () => {
    expect(limparCaminho('/x#access_token=abc&refresh_token=def')).toBe('/x')
  })
  it('vazio vira «/» e texto enorme é cortado em 500', () => {
    expect(limparCaminho('')).toBe('/')
    expect(limparCaminho('/' + 'a'.repeat(900))).toHaveLength(500)
  })
})

describe('montarContexto', () => {
  it('junta página, tela, navegador e versão', () => {
    expect(montarContexto({ caminho: '/inicio?token=z', largura: 390, altura: 844, navegador: 'Firefox', versao: '1.2.3' })).toEqual({
      pagina: '/inicio',
      contexto: { largura: 390, altura: 844, navegador: 'Firefox', versao: '1.2.3' },
    })
  })
  it('versão ausente ou em branco vira «dev»', () => {
    expect(montarContexto({ caminho: '/' }).contexto.versao).toBe('dev')
    expect(montarContexto({ caminho: '/', versao: '  ' }).contexto.versao).toBe('dev')
  })
  it('descarta tela inválida e corta navegador longo', () => {
    const r = montarContexto({ caminho: '/', largura: -1, altura: NaN, navegador: 'n'.repeat(900) })
    expect(r.contexto.largura).toBeUndefined()
    expect(r.contexto.altura).toBeUndefined()
    expect(r.contexto.navegador).toHaveLength(300)
  })
  it('o contexto cabe no limite de 4 mil caracteres do banco', () => {
    const r = montarContexto({ caminho: '/', largura: 1920, altura: 1080, navegador: 'n'.repeat(900), versao: 'v' })
    expect(JSON.stringify(r.contexto).length).toBeLessThan(4000)
  })
})

describe('validarDescricao', () => {
  it('recusa curto, em branco e longo demais', () => {
    expect(validarDescricao('  a ')).not.toBeNull()
    expect(validarDescricao('')).not.toBeNull()
    expect(validarDescricao('x'.repeat(4001))).not.toBeNull()
  })
  it('aceita o intervalo 3 a 4000', () => {
    expect(validarDescricao('abc')).toBeNull()
    expect(validarDescricao('x'.repeat(4000))).toBeNull()
  })
})
