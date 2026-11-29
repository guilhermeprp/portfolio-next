'use client'
import { HTML_LANG, LANG_COOKIE, LANG_COOKIE_MAX_AGE, type Locale } from '@/language/config'

export default function LanguageSwitch({ to, label, children }: { to: Locale; label: string; children: React.ReactNode }) {
  const remember = () => {
    document.cookie = `${LANG_COOKIE}=${to}; Path=/; Max-Age=${LANG_COOKIE_MAX_AGE}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`
  }
  return (
    // <a> de propósito: navegação completa, para o script do pre-loader rodar de novo no documento novo
    <a
      href={`/${to}`}
      hrefLang={HTML_LANG[to]}
      lang={HTML_LANG[to]}
      aria-label={label}
      title={label}
      onClick={remember}
      className="relative block p-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--red)"
    >
      {children}
    </a>
  )
}
