import 'server-only'
import en from './en/locale.json'
import pt from './pt/locale.json'
import type { Locale } from './config'

export type Dictionary = typeof en
// Se faltar alguma chave no pt.json, o tsc acusa aqui.
const dictionaries: Record<Locale, Dictionary> = { en, pt }

export function getDictionary(lang: Locale): Dictionary {
  return dictionaries[lang]
}
