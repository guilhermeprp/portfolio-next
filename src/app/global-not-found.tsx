import { Roboto } from 'next/font/google'
import './globals.css'
import { getDictionary } from '@/language/dictionaries'
import { HTML_LANG } from '@/language/config'
import { Seal } from '@/shared/components/seal'
import { robotoBlack } from '@/shared/fonts'

const roboto = Roboto({ weight: '400', subsets: ['latin'] })

export const metadata = { title: getDictionary('en').notFound.metaTitle }

export default function GlobalNotFound() {
	const items = (['pt', 'en'] as const).map((lang) => ({ lang, t: getDictionary(lang).notFound }))
	return (
		<html lang="en" className={robotoBlack.variable}>
			<body className={roboto.className}>
				<main className="flex min-h-dvh flex-col items-center justify-center gap-12 p-8 text-center">
					<Seal className="size-28" />
					{items.map(({ lang, t }) => (
						<section key={lang} lang={HTML_LANG[lang]}>
							<h1 className="text-3xl font-black font-(family-name:--font-title)">{t.title}</h1>
							<p className="mt-2">{t.text}</p>
							<p className="mt-4">
								<a href={`/${lang}`} hrefLang={HTML_LANG[lang]} className="underline">
									{t.back}
								</a>
							</p>
						</section>
					))}
				</main>
			</body>
		</html>
	)
}
