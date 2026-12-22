'use client'

import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DsCard } from '@/components/ds/layout/ds-card'
import { Button } from '@/components/ui/button'
import { serieMenorPrecoPorDia } from '@/lib/promos/historico'
import { formatarPreco } from '@/lib/promos/formatar'
import type { Oferta } from '@/lib/promos/tipos'

const PERIODOS = [
  { rotulo: '7 dias', dias: 7 },
  { rotulo: '30 dias', dias: 30 },
  { rotulo: '90 dias', dias: 90 },
  { rotulo: 'Tudo', dias: null },
] as const

const rotuloDia = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

export function GraficoHistorico({ ofertas }: { ofertas: Pick<Oferta, 'preco' | 'data_criacao'>[] }) {
  // abre no menor período com pelo menos 2 dias de preço; produto só com ofertas antigas abre em «Tudo»
  const [dias, setDias] = useState<number | null>(
    () => PERIODOS.find((p) => p.dias !== null && serieMenorPrecoPorDia(ofertas, p.dias).length >= 2)?.dias ?? null,
  )
  const serie = useMemo(() => serieMenorPrecoPorDia(ofertas, dias), [ofertas, dias])

  return (
    <DsCard className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Menor preço por dia</h2>
        <div className="flex gap-1" role="group" aria-label="Período do gráfico">
          {PERIODOS.map((p) => (
            <Button key={p.rotulo} size="sm" variant={dias === p.dias ? 'default' : 'outline'} aria-pressed={dias === p.dias} onClick={() => setDias(p.dias)}>
              {p.rotulo}
            </Button>
          ))}
        </div>
      </div>
      {serie.length < 2 ? (
        <p className="py-8 text-center text-sm text-[var(--ds-text-3)]">Poucas ofertas neste período para desenhar o histórico.</p>
      ) : (
        <div className="h-56" role="img" aria-label={`Histórico do menor preço por dia, ${serie.length} dias`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <CartesianGrid stroke="var(--ds-chart-grid)" vertical={false} />
              <XAxis dataKey="dia" tickFormatter={rotuloDia} stroke="var(--ds-chart-axis)" fontSize={12} tickLine={false} minTickGap={24} />
              <YAxis tickFormatter={(v: number) => formatarPreco(v)} stroke="var(--ds-chart-axis)" fontSize={12} tickLine={false} axisLine={false} width={88} domain={['auto', 'auto']} />
              <Tooltip
                formatter={(v) => [formatarPreco(Number(v)), 'Menor preço']}
                labelFormatter={(d) => rotuloDia(String(d))}
                contentStyle={{ background: 'var(--ds-surface)', border: '1px solid var(--ds-border)', borderRadius: 8, color: 'var(--ds-text)' }}
              />
              <Line type="monotone" dataKey="menor" stroke="var(--ds-chart-1)" strokeWidth={2} dot={serie.length < 40} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </DsCard>
  )
}
