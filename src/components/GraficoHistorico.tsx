'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import type { Promocao } from '@/lib/types'

type Props = { dados: Promocao[] }

export function GraficoHistorico({ dados }: Props) {
  // Monta pontos em ordem cronológica para o gráfico
  const pontos = [...dados]
    .reverse()
    .map((p) => ({
      data: p.data_criacao
        ? new Date(p.data_criacao).toLocaleDateString('pt-BR', {
            month: 'short',
            day: 'numeric',
          })
        : '',
      preco: p.preco ?? 0,
      loja: p.lojas?.nome ?? '',
    }))

  return (
    <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-4 mb-6">
      <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-4">
        Histórico de preços
      </h3>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={pontos} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
          <XAxis
            dataKey="data"
            tick={{ fontSize: 11, fill: '#6b7280' }}
            tickLine={false}
            axisLine={false}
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
            formatter={(value: number) => [
              value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
              'Preço',
            ]}
          />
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
