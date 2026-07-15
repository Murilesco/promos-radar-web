import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { NovoAlertaWizard } from '@/components/NovoAlertaWizard'

// Página protegida: redireciona para home se não autenticado
export default async function PaginaNovoAlerta() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/')
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1">🎯 Criar alerta com curadoria</h1>
        <p className="text-sm text-gray-500">
          Escolha o produto certo e revise os anúncios antes de criar o alerta.
        </p>
      </div>
      <NovoAlertaWizard />
    </div>
  )
}
