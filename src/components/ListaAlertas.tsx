'use client'

import { useEffect, useState } from 'react'
import type { AlertaUsuario } from '@/lib/types'
import { useUser } from '@/hooks/useUser'
import { createClient } from '@/lib/supabase/client'

export function ListaAlertas() {
  const { user } = useUser()
  const [alertas, setAlertas] = useState<AlertaUsuario[]>([])
  const [carregando, setCarregando] = useState(true)
  const [termo, setTermo] = useState('')
  const [precoLimite, setPrecoLimite] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function buscarAlertas() {
    if (!user) return
    const supabase = createClient()
    const { data } = await supabase
      .from('alertas_usuarios')
      .select('*')
      .eq('user_id', user.id)
      .eq('ativo', true)
      .order('criado_em', { ascending: false })
    setAlertas((data as AlertaUsuario[]) ?? [])
    setCarregando(false)
  }

  useEffect(() => { buscarAlertas() }, [user])

  async function adicionarAlerta() {
    if (!user || !termo.trim()) return
    setSalvando(true)
    setErro('')

    const supabase = createClient()
    const { error } = await supabase.from('alertas_usuarios').insert({
      user_id: user.id,
      termo: termo.trim(),
      preco_limite: precoLimite ? parseFloat(precoLimite.replace(',', '.')) : null,
      ativo: true,
    })

    setSalvando(false)
    if (error) {
      setErro('Erro ao salvar alerta. Tente novamente.')
    } else {
      setTermo('')
      setPrecoLimite('')
      buscarAlertas()
    }
  }

  async function removerAlerta(id: number) {
    const supabase = createClient()
    // Soft delete: apenas desativa
    await supabase.from('alertas_usuarios').update({ ativo: false }).eq('id', id)
    setAlertas((prev) => prev.filter((a) => a.id !== id))
  }

  if (carregando) {
    return (
      <div className="max-w-2xl mx-auto">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-14 bg-[#1a1a1a] rounded-xl mb-3 animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* Formulário de novo alerta */}
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-5 mb-6">
        <h2 className="text-sm font-semibold text-gray-300 mb-4">Adicionar novo alerta</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Produto ou termo (ex: RTX 4070)"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') adicionarAlerta() }}
            className="flex-1 bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#00c853] transition-colors"
          />
          <input
            type="number"
            placeholder="Preço limite (opcional)"
            value={precoLimite}
            onChange={(e) => setPrecoLimite(e.target.value)}
            min="0"
            step="0.01"
            className="w-full sm:w-44 bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#00c853] transition-colors"
          />
          <button
            onClick={adicionarAlerta}
            disabled={salvando || !termo.trim()}
            className="px-5 py-2 bg-[#00c853] hover:bg-[#00e060] text-black text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          >
            {salvando ? 'Salvando...' : '+ Salvar'}
          </button>
        </div>
        {erro && <p className="text-red-400 text-xs mt-2">{erro}</p>}
      </div>

      {/* Lista de alertas ativos */}
      {alertas.length === 0 ? (
        <p className="text-center text-gray-600 py-12">
          Nenhum alerta cadastrado ainda. Adicione um acima!
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {alertas.map((alerta) => (
            <div
              key={alerta.id}
              className="flex items-center gap-3 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl px-4 py-3 group"
            >
              <span className="text-[#00c853] flex-shrink-0">🔔</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{alerta.termo}</p>
                {alerta.preco_limite !== null && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Abaixo de{' '}
                    {alerta.preco_limite.toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    })}
                  </p>
                )}
              </div>
              <button
                onClick={() => removerAlerta(alerta.id)}
                aria-label={`Remover alerta para ${alerta.termo}`}
                className="text-gray-600 hover:text-red-400 text-sm transition-colors px-2 opacity-0 group-hover:opacity-100"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
