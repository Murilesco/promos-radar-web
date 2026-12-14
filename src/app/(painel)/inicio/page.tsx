import { redirect } from 'next/navigation'

/** Entrada da área logada (destino padrão depois do login): a tela principal de quem entra são os alertas. */
export default function Inicio() {
  redirect('/alertas')
}
