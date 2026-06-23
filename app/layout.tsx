import type { Metadata } from 'next'
import { Toaster } from 'react-hot-toast'
import { AppProvider } from '@/lib/context'
import { SpeedInsights } from '@vercel/speed-insights/next'
import './globals.css'

export const metadata: Metadata = {
  title: 'BADHON UFTB — Blood Donor Directory',
  description: 'Find blood donors from University of Frontier Technology.',
  keywords: 'blood donor, UFTB, Dhaka, Bangladesh, blood group, emergency blood',
  openGraph: {
    title: 'BADHON UFTB — Blood Donor Directory',
    description: 'Find blood donors from University of Frontier Technology.',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark-mode">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&family=Economica:wght@400;700&family=Hind+Siliguri:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body className="antialiased">
        <AppProvider>
          <div className="noise-overlay" />
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: 'var(--card)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
              },
              success: { iconTheme: { primary: '#e63946', secondary: '#fff' } },
            }}
          />
          <SpeedInsights />
        </AppProvider>
      </body>
    </html>
  )
}
