import { describe, expect, it } from 'vitest'
import { APP_USER_EMAIL_HEADER, APP_USER_ID_HEADER, lerIdentidade, limparCabecalhosDeIdentidade } from './app-headers'

describe('cabeçalhos de identidade', () => {
  it('lê quando os dois existem', () => {
    const h = new Headers({ [APP_USER_ID_HEADER]: 'u1', [APP_USER_EMAIL_HEADER]: 'a@exemplo.com' })
    expect(lerIdentidade(h)).toEqual({ userId: 'u1', userEmail: 'a@exemplo.com' })
  })
  it('devolve null se faltar algum ou vier vazio', () => {
    expect(lerIdentidade(new Headers({ [APP_USER_ID_HEADER]: 'u1' }))).toBeNull()
    expect(lerIdentidade(new Headers({ [APP_USER_ID_HEADER]: 'u1', [APP_USER_EMAIL_HEADER]: '' }))).toBeNull()
  })
  it('limpar remove cabeçalho forjado por quem chama de fora', () => {
    const h = new Headers({ [APP_USER_ID_HEADER]: 'forjado', [APP_USER_EMAIL_HEADER]: 'x@exemplo.com', accept: '*/*' })
    limparCabecalhosDeIdentidade(h)
    expect(lerIdentidade(h)).toBeNull()
    expect(h.get('accept')).toBe('*/*')
  })
})
