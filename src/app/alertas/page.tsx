import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ListaAlertas } from '@/components/ListaAlertas'

// Página protegida: redireciona para home se não autenticado
export default async function PaginaAlertas() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/')
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1">🔔 Meus Alertas</h1>
        <p className="text-sm text-gray-500">
          Você será notificado por e-mail quando uma promoção aparecer.
        </p>
      </div>
      <ListaAlertas />
    </div>
  )
}
