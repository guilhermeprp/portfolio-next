import { NextResponse, type NextRequest } from 'next/server'
import { DEFAULT_LOCALE, LANG_COOKIE, LANG_COOKIE_MAX_AGE, hasLocale, type Locale } from '@/language/config'

// Só roda em "/": decide o idioma pelo cookie ou pelo Accept-Language e redireciona.
export function proxy(request: NextRequest) {
  const saved = request.cookies.get(LANG_COOKIE)?.value
  const lang: Locale = hasLocale(saved) ? saved : fromAcceptLanguage(request.headers.get('accept-language'))

  const url = request.nextUrl.clone() // preserva ?utm_...
  url.pathname = `/${lang}`
  const res = NextResponse.redirect(url, 307)
  res.headers.set('Vary', 'Cookie, Accept-Language')
  res.headers.set('Cache-Control', 'private, no-store')
  if (saved !== lang) {
    res.cookies.set(LANG_COOKIE, lang, {
      path: '/',
      maxAge: LANG_COOKIE_MAX_AGE,
      sameSite: 'lax',
      // Atras de proxy/CDN o protocolo chega em x-forwarded-proto (primeiro valor da lista).
      secure:
        request.nextUrl.protocol === 'https:' ||
        request.headers.get('x-forwarded-proto')?.split(',')[0].trim() === 'https',
    })
  }
  return res
}

// Primeiro idioma pt ou en por ordem de q (empate mantém a ordem do header); sem nenhum, o padrão.
function fromAcceptLanguage(header: string | null): Locale {
  const hit = (header ?? '')
    .split(',')
    .map((part, i) => {
      const [tag, ...params] = part.trim().toLowerCase().split(';')
      const q = Number(params.map((p) => p.trim()).find((p) => p.startsWith('q='))?.slice(2) ?? 1)
      return { tag, q: Number.isFinite(q) ? q : 0, i }
    })
    .filter((l) => l.q > 0 && /^(pt|en)(-|$)/.test(l.tag))
    .sort((a, b) => b.q - a.q || a.i - b.i)[0]
  return hit?.tag.startsWith('pt') ? 'pt' : DEFAULT_LOCALE
}

export const config = { matcher: '/' }
