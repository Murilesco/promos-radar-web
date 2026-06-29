import dynamic from 'next/dynamic'
import { createClient } from '@/lib/supabase/server'
import type { Promocao } from '@/lib/types'

// Recharts usa APIs do browser — desativa SSR para o gráfico
const GraficoHistorico = dynamic(
  () => import('@/components/GraficoHistorico').then((m) => m.GraficoHistorico),
  { ssr: false, loading: () => <div className="h-52 bg-[#1a1a1a] rounded-xl animate-pulse mb-6" /> }
)

type Params = { params: { nome: string } }

function formatarPreco(v: number | null) {
  if (v === null) return '—'
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatarData(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
}

export default async function PaginaProduto({ params }: Params) {
  const nomeProduto = decodeURIComponent(params.nome)
  const supabase = createClient()

  const { data } = await supabase
    .from('promocoes')
    .select('*, lojas(nome)')
    .ilike('produto', `%${nomeProduto}%`)
    .not('preco', 'is', null)
    .order('data_criacao', { ascending: false })
    .limit(200)

  const promos = (data as Promocao[]) ?? []

  // Menor preço histórico para destacar no gráfico e na tabela
  const menorPreco = promos.reduce(
    (min, p) => (p.preco !== null && p.preco < min ? p.preco : min),
    Infinity
  )
  const precoAtual = promos[0]?.preco ?? null
  const eMenorHistorico = precoAtual !== null && precoAtual <= menorPreco && promos.length > 1

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">{nomeProduto}</h1>
          {eMenorHistorico && (
            <span className="text-xs bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded-full font-medium">
              🔥 Menor preço histórico
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-1">
          {promos.length} aparição{promos.length !== 1 ? 'ções' : ''} encontrada{promos.length !== 1 ? 's' : ''}
        </p>
      </div>

      {promos.length > 1 && <GraficoHistorico dados={promos} />}

      {/* Tabela de histórico */}
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl overflow-hidden mt-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2a2a] text-xs text-gray-500">
                <th className="px-4 py-3 text-left">Data</th>
                <th className="px-4 py-3 text-left">Preço</th>
                <th className="px-4 py-3 text-left">De</th>
                <th className="px-4 py-3 text-left">Loja</th>
                <th className="px-4 py-3 text-left">Link</th>
              </tr>
            </thead>
            <tbody>
              {promos.map((p) => (
                <tr key={p.id} className="border-b border-[#2a2a2a] last:border-0 hover:bg-[#222] transition-colors">
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap text-xs">
                    {formatarData(p.data_criacao)}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    <span className={p.preco === menorPreco ? 'text-[#00c853]' : 'text-gray-100'}>
                      {formatarPreco(p.preco)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 line-through text-xs">
                    {formatarPreco(p.preco_de)}
                  </td>
                  <td className="px-4 py-3 text-gray-300 text-xs">
                    {p.lojas?.nome ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    {p.link ? (
                      <a
                        href={p.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#00c853] hover:underline text-xs"
                      >
                        Ver oferta →
                      </a>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
