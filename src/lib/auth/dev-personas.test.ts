import { describe, expect, it } from 'vitest'
import { devBypassLigado, personaPorChave } from './dev-personas'

describe('dev bypass', () => {
  it('só liga em desenvolvimento COM a flag', () => {
    expect(devBypassLigado({ NODE_ENV: 'development', DEV_AUTH_BYPASS: 'true' })).toBe(true)
    expect(devBypassLigado({ NODE_ENV: 'production', DEV_AUTH_BYPASS: 'true' })).toBe(false)
    expect(devBypassLigado({ NODE_ENV: 'development', DEV_AUTH_BYPASS: 'false' })).toBe(false)
    expect(devBypassLigado({ NODE_ENV: 'development' })).toBe(false)
  })
  it('personas usam e-mail de exemplo e recusam chave desconhecida', () => {
    expect(personaPorChave('admin')?.email).toBe('admin@exemplo.local')
    expect(personaPorChave('root')).toBeNull()
  })
})
