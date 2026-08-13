import './globals.css'
import { Providers } from './providers'
import { Inter, Space_Grotesk, JetBrains_Mono } from 'next/font/google'

const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' })
const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-display', display: 'swap' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' })

export const metadata = {
  title: 'Ledger Room — Web3 Portfolio Dashboard',
  description: 'Suivi automatique et temps reel de portefeuille onchain Solana & Base — prix live, allocation, PnL.'
}

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className="dark" suppressHydrationWarning>
      <body className={`${body.variable} ${display.variable} ${mono.variable} min-h-screen bg-[#07090f] text-slate-100 antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
