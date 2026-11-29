import { notFound } from 'next/navigation'
import Banner from '@/app/_components/banner/banner'
import Navigation from '@/app/_components/navigation'
import Projects from '@/app/_components/projects/projects'
import { Experience } from '@/components/home/experience/experience'
import { hasLocale } from '@/language/config'
import { getDictionary } from '@/language/dictionaries'

export default async function Landing({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const t = getDictionary(lang)
  return (
    <main className="relative flex flex-col">
      <Navigation t={t.nav} lang={lang} languageLabel={t.languageSwitch.label} />
      <Banner t={t.banner} />
      <Projects t={t.projects} />
      <Experience t={t.experience} />
    </main>
  )
}
