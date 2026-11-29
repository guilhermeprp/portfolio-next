import { HTML_LANG, LOCALES, type Locale } from '@/language/config'
import type { Dictionary } from '@/language/dictionaries'
import { EMPLOYER, GITHUB_URL, LINKEDIN_URL, SITE_URL } from '@/config/site'

const SKILLS = ['Angular', 'React', 'Next.js', 'TypeScript', 'Design Systems', '.NET', 'Accessibility']

export function buildJsonLd(lang: Locale, t: Dictionary['metadata'], name: string) {
  const person = { '@id': `${SITE_URL}/#person` }
  const website = { '@id': `${SITE_URL}/#website` }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        ...person,
        name,
        jobTitle: t.jobTitle,
        url: `${SITE_URL}/${lang}`,
        sameAs: [GITHUB_URL, LINKEDIN_URL],
        worksFor: { '@type': 'Organization', name: EMPLOYER.name, url: EMPLOYER.url },
        knowsAbout: SKILLS,
      },
      {
        '@type': 'WebSite',
        ...website,
        url: `${SITE_URL}/`,
        name,
        inLanguage: LOCALES.map((l) => HTML_LANG[l]),
        publisher: person,
      },
      {
        '@type': 'ProfilePage',
        url: `${SITE_URL}/${lang}`,
        name: t.title,
        inLanguage: HTML_LANG[lang],
        mainEntity: person,
        isPartOf: website,
      },
    ],
  }
}
