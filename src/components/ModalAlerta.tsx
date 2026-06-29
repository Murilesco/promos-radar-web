'use client'

import { useEffect, useRef, useState } from 'react'
import { useUser } from '@/hooks/useUser'
import { createClient } from '@/lib/supabase/client'

type Props = {
  termoInicial: string
  onFechar: () => void
  onSalvo: () => void
}

export function ModalAlerta({ termoInicial, onFechar, onSalvo }: Props) {
  const { user } = useUser()
  const [termo, setTermo] = useState(termoInicial)
  const [tipoAlerta, setTipoAlerta] = useState<'qualquer' | 'limite'>('qualquer')
  const [precoLimite, setPrecoLimite] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  // Foca no campo de termo ao abrir
  useEffect(() => { inputRef.current?.select() }, [])

  // Fecha ao pressionar Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onFechar])

  async function salvar() {
    if (!user || !termo.trim()) return
    setSalvando(true)
    setErro('')

    const supabase = createClient()
    const { error } = await supabase.from('alertas_usuarios').insert({
      user_id: user.id,
      termo: termo.trim(),
      preco_limite:
        tipoAlerta === 'limite' && precoLimite
          ? parseFloat(precoLimite.replace(',', '.'))
          : null,
      ativo: true,
    })

    setSalvando(false)
    if (error) {
      setErro('Erro ao salvar o alerta. Tente novamente.')
    } else {
      onSalvo()
    }
  }

  const btnBase = 'flex-1 py-2 rounded-lg text-sm border transition-colors'
  const btnAtivo = 'border-[#00c853] text-[#00c853] bg-[#00c853]/10'
  const btnInativo = 'border-[#2a2a2a] text-gray-400 hover:border-gray-500'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onFechar}
        aria-hidden="true"
      />

      <div className="relative z-10 bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h2 className="text-base font-semibold mb-5">🔔 Criar alerta</h2>

        <div className="flex flex-col gap-4">
          {/* Termo */}
          <div>
            <label className="text-xs text-gray-400 mb-1 block">
              Produto ou termo a monitorar
            </label>
            <input
              ref={inputRef}
              type="text"
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              placeholder="Ex: RTX 4070, iPhone 15..."
              className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#00c853] transition-colors"
            />
          </div>

          {/* Tipo de alerta */}
          <div>
            <label className="text-xs text-gray-400 mb-2 block">Quando avisar?</label>
            <div className="flex gap-2">
              <button
                onClick={() => setTipoAlerta('qualquer')}
                className={`${btnBase} ${tipoAlerta === 'qualquer' ? btnAtivo : btnInativo}`}
              >
                Qualquer preço
              </button>
              <button
                onClick={() => setTipoAlerta('limite')}
                className={`${btnBase} ${tipoAlerta === 'limite' ? btnAtivo : btnInativo}`}
              >
                Abaixo de R$
              </button>
            </div>
          </div>

          {/* Preço limite (condicional) */}
          {tipoAlerta === 'limite' && (
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Preço limite (R$)</label>
              <input
                type="number"
                value={precoLimite}
                onChange={(e) => setPrecoLimite(e.target.value)}
                placeholder="0,00"
                min="0"
                step="0.01"
                className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#00c853] transition-colors"
              />
            </div>
          )}

          {erro && <p className="text-red-400 text-xs">{erro}</p>}

          <div className="flex gap-2 mt-1">
            <button
              onClick={onFechar}
              className="flex-1 py-2 rounded-lg border border-[#2a2a2a] text-gray-400 text-sm hover:border-gray-500 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={salvar}
              disabled={salvando || !termo.trim()}
              className="flex-1 py-2 rounded-lg bg-[#00c853] hover:bg-[#00e060] text-black text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {salvando ? 'Salvando...' : 'Confirmar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
