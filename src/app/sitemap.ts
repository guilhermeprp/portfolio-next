import type { MetadataRoute } from 'next'
import { LOCALES } from '@/language/config'
import { SITE_URL } from '@/config/site'
import { languagePaths } from '@/shared/seo/alternates'

const absolute = (path: string) => new URL(path, SITE_URL).href

// "/" fica de fora: é um redirect por idioma.
export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(Object.entries(languagePaths()).map(([k, v]) => [k, absolute(v)]))
  return LOCALES.map((lang) => ({ url: absolute(`/${lang}`), alternates: { languages } }))
}
