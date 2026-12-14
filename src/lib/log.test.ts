import { afterEach, describe, expect, it, vi } from 'vitest'
import { linhaJson, log } from './log'

const AGORA = new Date('2026-09-23T12:00:00.000Z')

describe('linhaJson (formato de produção)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('uma linha JSON com hora, nível, módulo, mensagem, dados e versão', () => {
    vi.stubEnv('APP_COMMIT_SHA', 'ea2c148a0f00')
    const linha = linhaJson('info', 'cadastros', 'item criado', { numero: 123 }, AGORA)
    expect(linha).not.toContain('\n')
    expect(JSON.parse(linha)).toEqual({
      ts: '2026-09-23T12:00:00.000Z',
      nivel: 'info',
      modulo: 'cadastros',
      msg: 'item criado',
      dados: { numero: 123 },
      versao: 'ea2c148',
    })
  })

  it('sem dados e sem versão, os campos somem', () => {
    vi.stubEnv('APP_COMMIT_SHA', '')
    const obj = JSON.parse(linhaJson('warn', 'email', 'sem dados', undefined, AGORA))
    expect(obj).not.toHaveProperty('dados')
    expect(obj).not.toHaveProperty('versao')
  })

  it('Error vira mensagem + tipo + stack, também quando aninhado', () => {
    const obj = JSON.parse(linhaJson('error', 'sincronizacao', 'sync falhou', { erro: new TypeError('boom') }, AGORA))
    expect(obj.dados.erro.erro).toBe('boom')
    expect(obj.dados.erro.tipo).toBe('TypeError')
    expect(obj.dados.erro.stack).toContain('TypeError: boom')
  })

  it('objeto com ciclo não quebra', () => {
    const a: Record<string, unknown> = { nome: 'a' }
    a.eu = a
    const obj = JSON.parse(linhaJson('info', 'x', 'ciclo', a, AGORA))
    expect(obj.dados).toEqual({ nome: 'a', eu: '[ciclo]' })
  })

  it('bigint vira texto', () => {
    expect(JSON.parse(linhaJson('info', 'x', 'n', { n: BigInt(10) }, AGORA)).dados.n).toBe('10')
  })
})

describe('log (nível mínimo e segurança)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('LOG_LEVEL filtra o que está abaixo', () => {
    vi.stubEnv('LOG_LEVEL', 'warn')
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    log.debug('m', 'debug')
    log.info('m', 'info')
    log.warn('m', 'warn')
    log.error('m', 'error')
    expect(logSpy).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledTimes(1)
  })

  it('cada nível vai para o console correspondente', () => {
    vi.stubEnv('LOG_LEVEL', 'debug')
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    log.info('cadastros', 'ok', { numero: 1 })
    log.error('cadastros', 'falhou')
    expect(logSpy).toHaveBeenCalledWith('[info] cadastros: ok', { numero: 1 })
    expect(errorSpy).toHaveBeenCalledWith('[error] cadastros: falhou')
  })

  it('nunca lança, mesmo se o console falhar', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {
      throw new Error('console quebrado')
    })
    expect(() => log.info('m', 'x')).not.toThrow()
  })
})
