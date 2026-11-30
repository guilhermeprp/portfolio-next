import styles from './section-title.module.css'

// Título no formato `< Título |`: o "<" e o cursor são só enfeite, então ficam fora do nome acessível.
export function SectionTitle({
	id,
	className,
	children,
}: {
	id: string
	className?: string
	children: string
}): React.JSX.Element {
	return (
		<h2 id={id} className={className ? `${styles.title} ${className} reveal` : `${styles.title} reveal`}>
			<span aria-hidden="true">{'< '}</span>
			{children}
			<span aria-hidden="true" className={styles.caret}>
				|
			</span>
		</h2>
	)
}
