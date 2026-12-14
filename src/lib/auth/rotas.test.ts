import { describe, expect, it } from 'vitest'
import { caminhoInternoSeguro, decidir, rotaPublica } from './rotas'

const PUB = ['/', '/login', '/api/auth/*'] as const

describe('rotaPublica', () => {
  it('casa exato e prefixo', () => {
    expect(rotaPublica('/', PUB)).toBe(true)
    expect(rotaPublica('/login', PUB)).toBe(true)
    expect(rotaPublica('/api/auth/callback', PUB)).toBe(true)
    expect(rotaPublica('/api/auth', PUB)).toBe(true)
  })
  it('não casa por prefixo parecido nem por sub-rota de rota exata', () => {
    expect(rotaPublica('/api/authx', PUB)).toBe(false)
    expect(rotaPublica('/login/outra', PUB)).toBe(false)
    expect(rotaPublica('/inicio', PUB)).toBe(false)
  })
})

describe('decidir', () => {
  it('anônimo: página privada → login; API privada → negar; pública → passar', () => {
    expect(decidir({ pathname: '/inicio', logado: false, publicas: PUB })).toBe('login')
    expect(decidir({ pathname: '/api/me', logado: false, publicas: PUB })).toBe('negar')
    expect(decidir({ pathname: '/', logado: false, publicas: PUB })).toBe('passar')
    expect(decidir({ pathname: '/api/auth/callback', logado: false, publicas: PUB })).toBe('passar')
  })
  it('logado: tudo passa, e /login manda para dentro', () => {
    expect(decidir({ pathname: '/inicio', logado: true, publicas: PUB })).toBe('passar')
    expect(decidir({ pathname: '/api/me', logado: true, publicas: PUB })).toBe('passar')
    expect(decidir({ pathname: '/login', logado: true, publicas: PUB })).toBe('ir-para-painel')
  })
})

describe('caminhoInternoSeguro', () => {
  it('aceita caminho interno', () => {
    expect(caminhoInternoSeguro('/usuarios?x=1')).toBe('/usuarios?x=1')
  })
  it('recusa destino externo ou disfarçado (open redirect)', () => {
    for (const ruim of ['https://golpe.example', '//golpe.example', '/\\golpe.example', 'javascript:alert(1)', '', null, undefined, '/a\nb']) {
      expect(caminhoInternoSeguro(ruim as string | null | undefined)).toBe('/inicio')
    }
  })
  it('usa o padrão informado', () => {
    expect(caminhoInternoSeguro('//x', '/home')).toBe('/home')
  })
})
