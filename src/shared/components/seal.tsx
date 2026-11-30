import styles from './seal.module.css'

// Selo GP: anel duplo com 8 marcas (gira devagar), G e P geométricos lado a lado em traço e `<>` na base. Decorativo.
export function Seal({ className }: { className?: string }): React.JSX.Element {
	return (
		<svg
			viewBox="0 0 64 64"
			className={`${styles.seal} ${className ?? ''}`}
			aria-hidden="true"
			focusable="false"
			fill="none"
			stroke="currentColor"
		>
			<g className={styles.ring}>
				<circle cx="32" cy="32" r="30.5" strokeOpacity="0.5" />
				<circle cx="32" cy="32" r="26" strokeOpacity="0.5" />
				<circle cx="32" cy="32" r="28.25" strokeWidth="3.5" strokeDasharray="1.2 20.99" />
			</g>
			<g strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
				<g transform="translate(2.5 -3)">
					<path d="M30.07 22.93A10 10 0 1 0 33 30h-7" />
					<path d="M38 40V20h3a5 5 0 0 1 0 10h-3" />
				</g>
				<path d="M28 43l-3 3 3 3M36 43l3 3-3 3" />
			</g>
		</svg>
	)
}
