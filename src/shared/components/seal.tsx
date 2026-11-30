import styles from './seal.module.css'

// Selo GP: anel duplo com 8 marcas (gira devagar), G e P entrelaçados em traço e `<>` na base. Decorativo.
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
				<path d="M34.07 24.93A10 10 0 1 0 36.95 33H31" transform="translate(2.75 -4)" />
				<path d="M33 46V20h4a4.5 4.5 0 0 1 0 9h-4" transform="translate(2.75 -4)" />
				<path d="M28 46l-3 3 3 3M36 46l3 3-3 3" />
			</g>
		</svg>
	)
}
