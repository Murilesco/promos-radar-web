'use client'

import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from 'react'
import { appConfig } from '../../../app.config'
import { chaveDoTema, TEMA_PADRAO, TEMAS, temaValido, type Tema } from '@/lib/tema'

interface ThemeContextValue {
  tema: Tema
  setTema: (tema: Tema) => void
  temas: typeof TEMAS
}

const ThemeContext = createContext<ThemeContextValue>({ tema: TEMA_PADRAO, setTema: () => {}, temas: TEMAS })

export function useTema() {
  return useContext(ThemeContext)
}

/** Aplica no <html>: data-theme (tokens --ds-*) e class "dark" (componentes de ui/). */
function aplicar(tema: Tema) {
  const html = document.documentElement
  html.setAttribute('data-theme', tema)
  html.classList.toggle('dark', tema === 'escuro')
}

// A fonte da verdade é o atributo data-theme do <html>: o script inicial (layout.tsx)
// já o define a partir do localStorage antes da tela aparecer.
function assinar(aoMudar: () => void) {
  const obs = new MutationObserver(aoMudar)
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => obs.disconnect()
}
function lerTema(): Tema {
  const atual = document.documentElement.getAttribute('data-theme')
  return temaValido(atual) ? atual : TEMA_PADRAO
}

/** A escolha fica só no navegador (localStorage). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const tema = useSyncExternalStore(assinar, lerTema, () => TEMA_PADRAO)

  const setTema = useCallback((novo: Tema) => {
    aplicar(novo)
    try {
      localStorage.setItem(chaveDoTema(appConfig.slug), novo)
    } catch {
      // navegador sem armazenamento: o tema vale só nesta visita
    }
  }, [])

  return <ThemeContext.Provider value={{ tema, setTema, temas: TEMAS }}>{children}</ThemeContext.Provider>
}
