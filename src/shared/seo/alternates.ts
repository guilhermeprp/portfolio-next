import { DEFAULT_LOCALE, HTML_LANG, LOCALES } from '@/language/config'

// Caminhos hreflang de todas as versões, compartilhados entre metadata e sitemap.
export function languagePaths(): Record<string, string> {
  return {
    ...Object.fromEntries(LOCALES.map((lang) => [HTML_LANG[lang], `/${lang}`])),
    'x-default': `/${DEFAULT_LOCALE}`,
  }
}
