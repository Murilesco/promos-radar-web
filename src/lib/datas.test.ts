import { describe, expect, it } from 'vitest'
import { ESLint } from 'eslint'
import { diaLocal, somarDias } from './datas'

describe('datas no fuso do negócio', () => {
  it('21h30 em São Paulo continua no mesmo dia (em UTC já seria o dia seguinte)', () => {
    const momento = new Date('2026-12-10T21:30:00-03:00')
    expect(momento.toISOString().slice(0, 10)).toBe('2026-12-11') // eslint-disable-line no-restricted-syntax -- mostra o erro que a regra evita
    expect(diaLocal(momento)).toBe('2026-12-10')
  })

  it('logo depois da meia-noite já é o dia seguinte', () => {
    expect(diaLocal(new Date('2026-12-11T00:05:00-03:00'))).toBe('2026-12-11')
  })

  it('soma e subtrai dias atravessando mês e ano', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28')
    expect(somarDias('2026-12-10', -60)).toBe('2026-10-11')
  })
})

describe('regra do lint contra o dia em UTC (contraprova)', () => {
  const lint = async (codigo: string) => {
    const [r] = await new ESLint().lintText(codigo, { filePath: 'src/exemplo.ts' })
    return r.messages.filter((m) => m.ruleId === 'no-restricted-syntax').length
  }

  it('reprova toISOString().slice(0, 10) e .split("T")[0]', async () => {
    expect(await lint('export const d = new Date().toISOString().slice(0, 10)\n')).toBe(1)
    expect(await lint("export const d = new Date().toISOString().split('T')[0]\n")).toBe(1)
  })

  it('aceita o jeito certo e o toISOString com hora (log)', async () => {
    expect(await lint("import { hoje } from '@/lib/datas'\nexport const d = hoje()\n")).toBe(0)
    expect(await lint('export const ts = new Date().toISOString()\n')).toBe(0)
  })
}, 60_000)
