import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Muppet Stage',
  description: 'AI Puppet Animation System',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
