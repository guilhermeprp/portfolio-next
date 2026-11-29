'use client';

import Magnetic from '../../shared/components/magnetic'
import LanguageSwitch from './language-switch'
import type { Dictionary } from '@/language/dictionaries'
import type { Locale } from '@/language/config'

export default function Navigation({ t, switchTo, switchLabel, flag }: {
	t: Dictionary['nav']
	switchTo: Locale
	switchLabel: string
	flag: React.ReactNode
}): React.JSX.Element {
	const clickbtn = () => {
		window.scrollTo(0, 0);
	};

	return (
		<nav aria-label={t.label} className='fixed inset-x-0 top-0 p-4 z-10 flex items-center justify-between'>
			<ul className='flex'>
				<Magnetic>
					<div className='relative p-4 cursor-pointer font-semibold'>
						<a onClick={clickbtn}>{t.home}</a>
					</div>
				</Magnetic>
				<Magnetic>
					<div className='relative p-4 cursor-pointer font-semibold'>
						<a onClick={clickbtn}>{t.about}</a>
					</div>
				</Magnetic>
			</ul>
			<Magnetic>
				<div className='relative'>
					<LanguageSwitch to={switchTo} label={switchLabel}>{flag}</LanguageSwitch>
				</div>
			</Magnetic>
		</nav>
	)
}
