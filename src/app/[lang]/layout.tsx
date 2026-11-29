import type { Metadata } from 'next'
import { Roboto } from 'next/font/google'
import { notFound } from 'next/navigation'
import '../globals.css'
import MotionProvider from '@/shared/components/motion-provider'
import PreLoader from '@/shared/components/pre-loader/pre-loader'
import PreLoaderSignal from '@/shared/components/pre-loader/pre-loader-signal'
import { HTML_LANG, LOCALES, hasLocale } from '@/language/config'
import { getDictionary } from '@/language/dictionaries'

const roboto = Roboto({ weight: '400', subsets: ['latin'] })
// NEXT_PUBLIC_SITE_URL (domínio final, 4.4) > domínio de produção da Vercel > localhost. Aceita valor sem protocolo.
const RAW_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
const SITE_URL = new URL(/^https?:\/\//.test(RAW_SITE_URL) ? RAW_SITE_URL : `https://${RAW_SITE_URL}`)

type Props = { children: React.ReactNode; params: Promise<{ lang: string }> }

export const dynamicParams = false
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }))
}

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const t = getDictionary(lang).metadata
  return {
    metadataBase: SITE_URL,
    title: t.title,
    description: t.description,
    icons: '/favicon.ico',
    alternates: {
      canonical: `/${lang}`,
      languages: { [HTML_LANG.en]: '/en', [HTML_LANG.pt]: '/pt', 'x-default': '/' },
    },
  }
}

export default async function LangLayout({ children, params }: Props) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  return (
    <html lang={HTML_LANG[lang]} suppressHydrationWarning>
      <body className={roboto.className}>
        <PreLoader />
        <MotionProvider>{children}</MotionProvider>
        <PreLoaderSignal />
      </body>
    </html>
  )
}
