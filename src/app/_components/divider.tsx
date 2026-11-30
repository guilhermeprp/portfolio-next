import styles from './divider.module.css'

// Divisor decorativo entre seções: linhas que somem nas pontas e uma estrela branca de 4 pontas (clip-path no CSS, sem SVG no HTML).
export function Divider(): React.JSX.Element {
	return (
		<div aria-hidden="true" className={styles.divider}>
			<span />
			<span className={styles.star} />
			<span />
		</div>
	)
}
