/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'http2.mlstatic.com',
      },
      {
        protocol: 'https',
        hostname: '*.mlstatic.com',
      },
    ],
  },
  // pdfkit lê arquivos de fonte (.afm) do disco em caminho relativo ao pacote
  // — se o webpack empacotar o código, esse caminho quebra (ENOENT). Mantendo
  // como pacote externo, ele é carregado via require() normal do Node.
  // better-sqlite3 entra pelo mesmo motivo (binário nativo).
  experimental: {
    serverComponentsExternalPackages: ['pdfkit', 'better-sqlite3'],
  },
}

export default nextConfig
