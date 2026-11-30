import { Roboto } from 'next/font/google'
import './globals.css'
import { getDictionary } from '@/language/dictionaries'
import { HTML_LANG, LANG_COOKIE, LOCALES, type Locale } from '@/language/config'
import { Crest } from '@/shared/components/crest'
import { robotoBlack } from '@/shared/fonts'

const roboto = Roboto({ weight: '400', subsets: ['latin'] })

export const metadata = { title: getDictionary('en').notFound.metaTitle }

const NOT_FOUND = Object.fromEntries(LOCALES.map((lang) => [lang, getDictionary(lang).notFound])) as Record<
	Locale,
	ReturnType<typeof getDictionary>['notFound']
>

// Script inline que roda antes da pintura e escolhe o idioma da 404: 1) primeiro segmento da URL,
// 2) cookie, 3) navigator.languages, 4) en. Grava html[data-lang], html[lang] e o <title>; o CSS mostra só o bloco daquele idioma.
// Mesma regra de CSP do pre-loader: nada de hash nem nonce no script-src.
// JSON só com ASCII (acentos viram escapes) e sem "<", para caber com segurança num script inline.
const TEXTS_JSON = JSON.stringify(
	Object.fromEntries(LOCALES.map((l) => [l, { html: HTML_LANG[l], title: NOT_FOUND[l].metaTitle }])),
).replace(/[^ -~]|</g, (c) => String.fromCharCode(92) + 'u' + c.charCodeAt(0).toString(16).padStart(4, '0'))

const LANG_SCRIPT = `(function(){var h=document.documentElement,T=${TEXTS_JSON};
function ok(v){return v&&T[v]?v:0}
var l=ok(location.pathname.split('/')[1]);
if(!l){var m=document.cookie.match(/(?:^|; )${LANG_COOKIE}=([^;]*)/);l=m&&ok(m[1])}
if(!l){var n=navigator.languages||[navigator.language];for(var i=0;i<n.length&&!l;i++){var s=String(n[i]).toLowerCase();if(/^(pt|en)(-|$)/.test(s))l=s.slice(0,2)}}
l=l||'en';
h.setAttribute('data-lang',l);h.lang=T[l].html;document.title=T[l].title})();`

// Sem JS nenhum data-lang é marcado e os dois blocos aparecem (ordem EN, PT, cada um com seu lang).
export default function GlobalNotFound() {
	return (
		<html lang="en" className={robotoBlack.variable} suppressHydrationWarning>
			<head>
				<script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
			</head>
			<body className={roboto.className}>
				<main className="flex min-h-dvh flex-col items-center justify-center gap-12 p-8 text-center">
					<Crest variant="full" className="size-30" />
					{LOCALES.map((lang) => {
						const t = NOT_FOUND[lang]
						return (
							<section key={lang} lang={HTML_LANG[lang]} className={HIDE_WHEN_OTHER[lang]}>
								<h1 className="text-3xl font-black font-(family-name:--font-title)">{t.title}</h1>
								<p className="mt-2">{t.text}</p>
								<p className="mt-4">
									<a href={`/${lang}`} hrefLang={HTML_LANG[lang]} className="underline">
										{t.back}
									</a>
								</p>
							</section>
						)
					})}
				</main>
			</body>
		</html>
	)
}

// Classes literais (o Tailwind precisa vê-las inteiras): display:none tira o bloco da árvore de acessibilidade.
const HIDE_WHEN_OTHER: Record<Locale, string> = {
	en: 'in-data-[lang=pt]:hidden',
	pt: 'in-data-[lang=en]:hidden',
}
