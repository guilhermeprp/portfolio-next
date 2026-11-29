export const LOCALES = ['en', 'pt'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'en'
export const HTML_LANG = { en: 'en', pt: 'pt-BR' } as const satisfies Record<Locale, string>
export const OG_LOCALE = { en: 'en_US', pt: 'pt_BR' } as const satisfies Record<Locale, string>
// Nome de cada idioma escrito nele mesmo.
export const NATIVE_NAME = { en: 'English', pt: 'Português' } as const satisfies Record<Locale, string>
export const LANG_COOKIE = 'lang'
export const LANG_COOKIE_MAX_AGE = 60 * 60 * 24 * 365
export const localeParams = () => LOCALES.map((lang) => ({ lang }))
export const hasLocale = (v: string | undefined): v is Locale =>
  !!v && (LOCALES as readonly string[]).includes(v)
