import 'server-only'
import type { Metadata } from 'next'
import { LOCALES, OG_LOCALE, type Locale } from '@/language/config'
import { getDictionary } from '@/language/dictionaries'
import { SITE_URL } from '@/config/site'
import { languagePaths } from './alternates'
import { IS_INDEXABLE } from './indexing'

export function buildMetadata(lang: Locale): Metadata {
  const { metadata: t, banner } = getDictionary(lang)
  return {
    metadataBase: new URL(SITE_URL),
    title: t.title,
    description: t.description,
    icons: '/favicon.ico',
    authors: [{ name: banner.name, url: `${SITE_URL}/` }],
    creator: banner.name,
    alternates: { canonical: `/${lang}`, languages: languagePaths() },
    openGraph: {
      type: 'website',
      siteName: banner.name,
      url: `/${lang}`,
      title: t.title,
      description: t.description,
      locale: OG_LOCALE[lang],
      alternateLocale: LOCALES.filter((l) => l !== lang).map((l) => OG_LOCALE[l]),
    },
    twitter: { card: 'summary_large_image', title: t.title, description: t.description },
    robots: IS_INDEXABLE
      ? { index: true, follow: true, googleBot: { 'max-image-preview': 'large' } }
      : { index: false, follow: false },
  }
}
