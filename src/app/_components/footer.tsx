import type { Dictionary } from '@/language/dictionaries'
import { Crest } from '@/shared/components/crest'
import { GITHUB_URL, LINKEDIN_URL } from '@/config/site'

const linkClass =
	'footer-link inline-flex min-h-11 min-w-11 items-center justify-center px-3 underline underline-offset-4'

export default function Footer({
	t,
	cursor,
	name,
	newTab,
}: {
	t: Dictionary['footer']
	cursor: Dictionary['cursor']
	name: string
	newTab: string
}): React.JSX.Element {
	const links = [
		{ href: GITHUB_URL, label: t.github, cursorLabel: cursor.code },
		{ href: LINKEDIN_URL, label: t.linkedin, cursorLabel: cursor.profile },
	]
	return (
		<footer className="reveal flex flex-col items-center gap-2 px-4 py-8 text-center">
			<Crest variant="compact" className="size-12 opacity-80" />
			<nav aria-label={t.label}>
				<ul className="flex flex-wrap justify-center">
					{links.map(({ href, label, cursorLabel }) => (
						<li key={href}>
							<a
								href={href}
								target="_blank"
								rel="me noopener noreferrer"
								data-cursor-label={cursorLabel}
								className={linkClass}
							>
								{label}
								<span className="sr-only"> {newTab}</span>
							</a>
						</li>
					))}
				</ul>
			</nav>
			<p>
				&copy; {new Date().getFullYear()} {name}. {t.rights}
			</p>
		</footer>
	)
}
