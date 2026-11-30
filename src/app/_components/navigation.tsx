import Magnetic from '../../shared/components/magnetic'
import LanguageSwitch from './language-switch'
import styles from './navigation.module.css'
import type { Dictionary } from '@/language/dictionaries'
import type { Locale } from '@/language/config'

const LINKS = [
	{ href: '#home', key: 'home' },
	{ href: '#about', key: 'about' },
	{ href: '#projects', key: 'projects' },
	{ href: '#experience', key: 'experience' },
] as const

export default function Navigation({
	t,
	lang,
	languageLabel,
}: {
	t: Dictionary['nav']
	lang: Locale
	languageLabel: string
}): React.JSX.Element {
	return (
		<nav
			aria-label={t.label}
			className={`${styles.nav} fixed inset-x-0 top-0 px-2 py-4 sm:p-4 z-20 flex items-center justify-between`}
		>
			<ul className="flex">
				{LINKS.map(({ href, key }) => (
					<Magnetic key={key}>
						<li className="relative tracking-wide">
							<a href={href} className="block px-1.5 py-3 sm:p-4">
								{t[key]}
							</a>
						</li>
					</Magnetic>
				))}
			</ul>
			<LanguageSwitch current={lang} label={languageLabel} />
		</nav>
	)
}
