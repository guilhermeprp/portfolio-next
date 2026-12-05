import styles from './about.module.css'

// Sigilos alquímicos de traço. Cada pilar do `locale.json` aponta para o seu pela chave `sigil`.
const SIGIL_PATHS = {
	aether: 'M16 4a12 12 0 1 0 0 24 12 12 0 0 0 0-24ZM16 9v14M9 16h14M11 11l10 10M21 11 11 21',
	fire: 'M16 5 28 26H4Z',
	iron: 'M13 12a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM18 14 26 6M19 6h7v7',
	mercury: 'M11 4a5 5 0 0 0 10 0M16 9a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM16 19v9M12 24h8',
} as const

type Sigil = keyof typeof SIGIL_PATHS

const isSigil = (name: string): name is Sigil => name in SIGIL_PATHS

export function AboutSigil({ name }: { name: string }): React.JSX.Element | null {
	if (!isSigil(name)) return null
	return (
		<svg
			className={styles.sigil}
			viewBox="0 0 32 32"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			focusable="false"
		>
			<path d={SIGIL_PATHS[name]} />
		</svg>
	)
}
