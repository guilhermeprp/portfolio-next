import styles from './section-title.module.css'

// Título no formato "Cap. I · Título". O capítulo é só enfeite, então fica fora do nome acessível do heading.
export function SectionTitle({
	id,
	chapter,
	className,
	children,
}: {
	id: string
	chapter: string
	className?: string
	children: string
}): React.JSX.Element {
	return (
		<h2
			id={id}
			className={className ? `${styles.title} ${className} turn-page` : `${styles.title} turn-page`}
		>
			<span aria-hidden="true" className={styles.chapter}>
				{chapter}
				<span className={styles.dot}> · </span>
			</span>
			{children}
		</h2>
	)
}
