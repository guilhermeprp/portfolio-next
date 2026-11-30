import Magnetic from '../../shared/components/magnetic'
import LanguageSwitch from './language-switch'
import NavBackdrop from './nav-backdrop'
import type { Dictionary } from '@/language/dictionaries'
import type { Locale } from '@/language/config'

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
		<nav aria-label={t.label} className="fixed inset-x-0 top-0 p-4 z-10 flex items-center justify-between">
			<NavBackdrop />
			<ul className="flex">
				<Magnetic>
					<li className="relative font-semibold">
						<a href="#home" className="block p-4">
							{t.home}
						</a>
					</li>
				</Magnetic>
				<Magnetic>
					<li className="relative font-semibold">
						<a href="#experience" className="block p-4">
							{t.experience}
						</a>
					</li>
				</Magnetic>
			</ul>
			<LanguageSwitch current={lang} label={languageLabel} />
		</nav>
	)
}
