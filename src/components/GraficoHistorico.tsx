'use client'

import { useState, useMemo } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import type { Promocao } from '@/lib/types'

type Periodo = '7d' | '30d' | '90d' | 'tudo'

const PERIODOS: { label: string; value: Periodo; dias: number | null }[] = [
  { label: '7d', value: '7d', dias: 7 },
  { label: '30d', value: '30d', dias: 30 },
  { label: '90d', value: '90d', dias: 90 },
  { label: 'Tudo', value: 'tudo', dias: null },
]

type Props = { dados: Promocao[] }

export function GraficoHistorico({ dados }: Props) {
  const [periodo, setPeriodo] = useState<Periodo>('30d')

  const pontos = useMemo(() => {
    const agora = Date.now()
    const conf = PERIODOS.find(p => p.value === periodo)!
    const limite = conf.dias ? agora - conf.dias * 86_400_000 : 0

    return [...dados]
      .filter(p => p.data_criacao && new Date(p.data_criacao).getTime() >= limite)
      .reverse()
      .map(p => ({
        data: p.data_criacao
          ? new Date(p.data_criacao).toLocaleDateString('pt-BR', {
              month: 'short',
              day: 'numeric',
            })
          : '',
        preco: p.preco ?? 0,
        loja: p.lojas?.nome ?? '',
      }))
  }, [dados, periodo])

  const menorPreco = pontos.length > 0 ? Math.min(...pontos.map(p => p.preco)) : null

  if (pontos.length === 0) {
    return (
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-4 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider">
            Histórico de preços
          </h3>
          <PeriodoSelector value={periodo} onChange={setPeriodo} />
        </div>
        <p className="text-center text-gray-600 text-sm py-8">
          Sem dados para este período
        </p>
      </div>
    )
  }

  return (
    <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-4 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider">
          Histórico de preços
        </h3>
        <PeriodoSelector value={periodo} onChange={setPeriodo} />
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={pontos} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
          <XAxis
            dataKey="data"
            tick={{ fontSize: 11, fill: '#6b7280' }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#6b7280' }}
            tickLine={false}
            axisLine={false}
            width={75}
            tickFormatter={(v: number) =>
              v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
            }
          />
          <Tooltip
            contentStyle={{
              background: '#1a1a1a',
              border: '1px solid #2a2a2a',
              borderRadius: 8,
              color: '#e0e0e0',
              fontSize: 12,
            }}
            formatter={(value: number, _: string, entry: { payload?: { loja?: string } }) => [
              value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
              entry.payload?.loja || 'Preço',
            ]}
          />
          {menorPreco !== null && (
            <ReferenceLine
              y={menorPreco}
              stroke="#00c853"
              strokeDasharray="4 4"
              strokeOpacity={0.4}
            />
          )}
          <Line
            type="monotone"
            dataKey="preco"
            stroke="#00c853"
            strokeWidth={2}
            dot={{ r: 3, fill: '#00c853', strokeWidth: 0 }}
            activeDot={{ r: 5, fill: '#00c853' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function PeriodoSelector({ value, onChange }: { value: Periodo; onChange: (p: Periodo) => void }) {
  return (
    <div className="flex items-center gap-0.5 bg-[#111] rounded-lg p-0.5 border border-[#2a2a2a]">
      {PERIODOS.map(p => (
        <button
          key={p.value}
          onClick={() => onChange(p.value)}
          className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
            value === p.value
              ? 'bg-[#00c853] text-black'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}
