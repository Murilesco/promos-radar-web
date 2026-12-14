import { describe, expect, it } from 'vitest'
import { executarLote, planejarItemLote, resumoLote, validarValorLote } from './lote'

describe('grade-cadastro / lote', () => {
  it('roda em sequência, pula quem a regra recusa e não para no erro', async () => {
    const ordem: string[] = []
    let emAndamento = 0
    let maxParalelo = 0
    const linhas = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
    const res = await executarLote({
      linhas,
      idDe: (l) => l.id,
      nomeDe: (l) => l.id.toUpperCase(),
      checar: (l) => (l.id === 'b' ? 'encerrado' : true),
      executar: async (l) => {
        emAndamento++
        maxParalelo = Math.max(maxParalelo, emAndamento)
        await new Promise((r) => setTimeout(r, 1))
        emAndamento--
        ordem.push(l.id)
        if (l.id === 'c') throw new Error('RLS recusou')
      },
    })
    expect(maxParalelo).toBe(1)
    expect(ordem).toEqual(['a', 'c', 'd'])
    expect(res.map((r) => r.estado)).toEqual(['ok', 'pulado', 'erro', 'ok'])
    expect(res[1].mensagem).toBe('encerrado')
    expect(res[2].mensagem).toBe('RLS recusou')
    expect(resumoLote(res)).toEqual({ ok: 2, erro: 1, pulado: 1 })
  })

  it('avisa o progresso a cada item', async () => {
    const fotos: number[] = []
    await executarLote({
      linhas: [1, 2],
      idDe: String,
      nomeDe: String,
      checar: () => true,
      executar: async () => {},
      onProgresso: (itens) => fotos.push(itens.filter((i) => i.estado !== 'pendente').length),
    })
    expect(fotos).toEqual([0, 1, 2])
  })
})

describe('lote com vários campos', () => {
  const opcoes = { opcoes: [{ value: 'true' }, { value: 'false' }] }
  it('valida lista e número', () => {
    expect(validarValorLote(opcoes, 'true')).toBe(true)
    expect(validarValorLote(opcoes, 'x')).toBe('Escolha um valor da lista.')
    const dia = { tipo: 'numero' as const, min: 1, max: 365, opcoes: [] }
    expect(validarValorLote(dia, '21')).toBe(true)
    expect(validarValorLote(dia, '')).toBe('Digite um número inteiro.')
    expect(validarValorLote(dia, '2.5')).toBe('Digite um número inteiro.')
    expect(validarValorLote(dia, '0')).toBe('O menor valor aceito é 1.')
    expect(validarValorLote(dia, '366')).toBe('O maior valor aceito é 365.')
  })
  it('aplica só o que a regra aceita e diz o motivo do resto', () => {
    const alt = [
      { campo: 'is_active', label: 'Ativo', valor: 'false' },
      { campo: 'dia', label: 'Dia', valor: '21' },
    ]
    const r = planejarItemLote({ ativo: false }, alt, (l, c) => (c === 'is_active' && !l.ativo ? 'já está assim' : true))
    expect(r.aplicar.map((a) => a.campo)).toEqual(['dia'])
    expect(r.pulados).toEqual(['Ativo: já está assim'])
    const todos = planejarItemLote({ ativo: true }, alt, () => true)
    expect(todos.aplicar).toHaveLength(2)
    expect(todos.pulados).toEqual([])
  })
})

