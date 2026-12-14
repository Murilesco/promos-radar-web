import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'
import { appConfig } from '../../app.config'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { QueryProvider } from '@/components/providers/QueryProvider'
import { AuthProvider } from '@/lib/auth/auth-context'
import { scriptTemaInicial } from '@/lib/tema'

export const metadata: Metadata = {
  title: appConfig.nome,
  description: appConfig.descricao,
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" data-theme="claro" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTemaInicial(appConfig.slug) }} />
      </head>
      <body>
        <ThemeProvider>
          <AuthProvider>
            <QueryProvider>{children}</QueryProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
