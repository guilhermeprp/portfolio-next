import Magnetic from '../../shared/components/magnetic'
import LanguageSwitch from './language-switch'
import styles from './navigation.module.css'
import type { Dictionary } from '@/language/dictionaries'
import type { Locale } from '@/language/config'

const LINKS = [
	{ href: '#home', key: 'home', cursor: 'top' },
	{ href: '#about', key: 'about', cursor: 'see' },
	{ href: '#projects', key: 'projects', cursor: 'see' },
	{ href: '#experience', key: 'experience', cursor: 'see' },
] as const

export default function Navigation({
	t,
	cursor,
	lang,
	languageLabel,
}: {
	t: Dictionary['nav']
	cursor: Dictionary['cursor']
	lang: Locale
	languageLabel: string
}): React.JSX.Element {
	return (
		<nav
			aria-label={t.label}
			className={`${styles.nav} fixed inset-x-0 top-0 px-2 py-4 sm:p-4 z-20 flex items-center justify-between`}
		>
			<ul className="flex">
				{LINKS.map(({ href, key, cursor: cursorKey }) => (
					<Magnetic key={key}>
						<li className="relative tracking-wide">
							<a href={href} data-cursor-label={cursor[cursorKey]} className="block px-1.5 py-3 sm:p-4">
								{t[key]}
							</a>
						</li>
					</Magnetic>
				))}
			</ul>
			<LanguageSwitch
				current={lang}
				label={languageLabel}
				cursorLabel={cursor.language}
				optionCursorLabel={cursor.switch}
			/>
		</nav>
	)
}
