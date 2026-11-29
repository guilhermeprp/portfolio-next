import LocaleProvider from '@/language/locale'
import MotionProvider from '@/shared/components/motion-provider'
import PreLoader from '@/shared/components/pre-loader/pre-loader'
import PreLoaderSignal from '@/shared/components/pre-loader/pre-loader-signal'
import type { Metadata } from 'next'
import { Roboto } from 'next/font/google'
import './globals.css'

const roboto = Roboto({ weight: '400', subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Guilherme Pimenta',
  description: 'Guilherme Pimenta\'s personal website',
  icons: "/assets/favicon.ico",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={roboto.className}>
        <PreLoader />
        <LocaleProvider>
          <MotionProvider>
            {children}
          </MotionProvider>
        </LocaleProvider>
        <PreLoaderSignal />
      </body>
    </html>
  )
}
