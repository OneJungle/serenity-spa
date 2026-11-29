import type { Metadata } from 'next'
import { Noto_Sans_TC } from 'next/font/google'
import './globals.css'

const sans = Noto_Sans_TC({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'One J Spa 預約',
  description: 'One J Spa 師傅預約管理',
  applicationName: 'One J Spa',
  manifest: '/manifest.json',
  icons: {
    icon: [{ url: '/logo.png', type: 'image/png' }],
    apple: [{ url: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png' }],
  },
}

export const viewport = {
  themeColor: '#7C9A82',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body className={`${sans.variable} font-sans`}>{children}</body>
    </html>
  )
}
