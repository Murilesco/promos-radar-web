import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { CuradoriaAnuncios } from '@/components/CuradoriaAnuncios'

// Página protegida: redireciona para home se não autenticado
export default async function PaginaNovoAlerta() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/')
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1">🎯 Curadoria de anúncios</h1>
        <p className="text-sm text-gray-500">
          Busque anúncios, vincule a produtos do catálogo e crie alertas.
        </p>
      </div>
      <CuradoriaAnuncios />
    </div>
  )
}
