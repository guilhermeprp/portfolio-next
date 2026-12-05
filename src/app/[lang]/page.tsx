import { notFound } from 'next/navigation'
import { About } from '@/app/_components/about'
import Banner from '@/app/_components/banner/banner'
import { Divider } from '@/app/_components/divider'
import Footer from '@/app/_components/footer'
import Navigation from '@/app/_components/navigation'
import { ReadingBar } from '@/app/_components/reading-bar'
import Projects from '@/app/_components/projects/projects'
import { Experience } from '@/app/_components/experience/experience'
import { hasLocale } from '@/language/config'
import { getDictionary } from '@/language/dictionaries'
import JsonLd from '@/shared/components/json-ld'
import { buildJsonLd } from '@/shared/seo/json-ld'

export default async function Landing({ params }: { params: Promise<{ lang: string }> }) {
	const { lang } = await params
	if (!hasLocale(lang)) notFound()
	const t = getDictionary(lang)
	return (
		<>
			<ReadingBar />
			<header>
				<Navigation t={t.nav} cursor={t.cursor} lang={lang} languageLabel={t.languageSwitch.label} />
			</header>
			<main className="relative flex flex-col">
				<Banner t={t.banner} cursorLabel={t.cursor.scroll} />
				<About t={t.about} />
				<Divider />
				<Projects t={t.projects} />
				<Divider />
				<Experience t={t.experience} />
				<JsonLd data={buildJsonLd(lang, t.metadata, t.banner.name)} />
			</main>
			<Footer t={t.footer} cursor={t.cursor} name={t.banner.name} newTab={t.projects.newTab} />
		</>
	)
}
