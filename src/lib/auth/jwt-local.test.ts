import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose'
import { describe, expect, it } from 'vitest'
import { jwksDoSupabase, verificarJwt } from './jwt-local'

describe('jwksDoSupabase', () => {
  it('aceita o endereço com BOM ou espaço em volta (variável colada de editor)', () => {
    expect(() => jwksDoSupabase('﻿https://exemplo.supabase.co/ \n')).not.toThrow()
    expect(() => jwksDoSupabase('https://exemplo.supabase.co')).not.toThrow()
  })
})

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres-ok'
const chave = (s: string) => new TextEncoder().encode(s)
const emitir = (claims: Record<string, unknown>, opts: { segredo?: string; exp?: string | number; aud?: string; iss?: string } = {}) => {
  let j = new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(opts.exp ?? '1h')
  if (opts.aud !== undefined) j = j.setAudience(opts.aud)
  if (opts.iss) j = j.setIssuer(opts.iss)
  return j.sign(chave(opts.segredo ?? SEGREDO))
}
const valido = { sub: '11111111-1111-1111-1111-111111111111', email: 'a@exemplo.com', role: 'authenticated' }

describe('verificarJwt', () => {
  it('aceita token válido e devolve id, e-mail e papel do token', async () => {
    const u = await verificarJwt(await emitir(valido, { aud: 'authenticated' }), { segredo: SEGREDO })
    expect(u).toEqual({ id: valido.sub, email: 'a@exemplo.com', role: 'authenticated' })
  })
  it('recusa assinatura de outro segredo', async () => {
    const t = await emitir(valido, { aud: 'authenticated', segredo: 'outro-segredo-qualquer-com-32-caracteres!!' })
    await expect(verificarJwt(t, { segredo: SEGREDO })).rejects.toThrow()
  })
  it('recusa token expirado', async () => {
    const t = await emitir(valido, { aud: 'authenticated', exp: Math.floor(Date.now() / 1000) - 60 })
    await expect(verificarJwt(t, { segredo: SEGREDO })).rejects.toThrow()
  })
  it('recusa audiência errada ou ausente', async () => {
    await expect(verificarJwt(await emitir(valido, { aud: 'outra' }), { segredo: SEGREDO })).rejects.toThrow()
    await expect(verificarJwt(await emitir(valido), { segredo: SEGREDO })).rejects.toThrow()
  })
  it('recusa a chave anon (role anon não é usuário logado)', async () => {
    await expect(verificarJwt(await emitir({ ...valido, role: 'anon' }, { aud: 'authenticated' }), { segredo: SEGREDO })).rejects.toThrow(/logado/)
  })
  it('recusa token sem sub', async () => {
    await expect(verificarJwt(await emitir({ role: 'authenticated' }, { aud: 'authenticated' }), { segredo: SEGREDO })).rejects.toThrow()
  })
  it('recusa algoritmo «none»', async () => {
    const b = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const falso = `${b({ alg: 'none', typ: 'JWT' })}.${b({ ...valido, aud: 'authenticated', exp: 9999999999 })}.`
    await expect(verificarJwt(falso, { segredo: SEGREDO })).rejects.toThrow()
  })
  it('confere o emissor quando informado', async () => {
    const t = await emitir(valido, { aud: 'authenticated', iss: 'http://a/auth/v1' })
    await expect(verificarJwt(t, { segredo: SEGREDO, emissor: 'http://a/auth/v1' })).resolves.toBeTruthy()
    await expect(verificarJwt(t, { segredo: SEGREDO, emissor: 'http://b/auth/v1' })).rejects.toThrow()
  })
  it('sem segredo nem JWKS configurados, falha alto', async () => {
    await expect(verificarJwt('x.y.z', { segredo: '' })).rejects.toThrow(/JWT_SECRET/)
  })
})

describe('verificarJwt — modo JWKS (Supabase nuvem, ES256)', () => {
  const montar = async () => {
    const { publicKey, privateKey } = await generateKeyPair('ES256')
    const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' }
    const jwks = createLocalJWKSet({ keys: [jwk] })
    const assinar = (claims: Record<string, unknown>, chavePrivada = privateKey) =>
      new SignJWT(claims).setProtectedHeader({ alg: 'ES256', kid: 'k1' }).setIssuedAt().setExpirationTime('1h').setAudience('authenticated').sign(chavePrivada)
    return { jwks, assinar }
  }
  it('aceita token ES256 assinado pela chave publicada', async () => {
    const { jwks, assinar } = await montar()
    await expect(verificarJwt(await assinar(valido), { jwks })).resolves.toEqual({ id: valido.sub, email: 'a@exemplo.com', role: 'authenticated' })
  })
  it('recusa token assinado por outra chave', async () => {
    const { jwks } = await montar()
    const outro = await montar()
    await expect(verificarJwt(await outro.assinar(valido), { jwks })).rejects.toThrow()
  })
  it('recusa token HS256 quando o modo é JWKS (troca de algoritmo)', async () => {
    const { jwks } = await montar()
    await expect(verificarJwt(await emitir(valido, { aud: 'authenticated' }), { jwks, segredo: SEGREDO })).rejects.toThrow()
  })
})
