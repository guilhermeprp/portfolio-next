import type { Dictionary } from '@/language/dictionaries'
import styles from './about.module.css'
import { SectionTitle } from './section-title'

export function About({ t }: { t: Dictionary['about'] }): React.JSX.Element {
	return (
		<section id="about" aria-labelledby="about-title" className={styles.section}>
			<SectionTitle id="about-title" chapter={t.chapter}>
				{t.title}
			</SectionTitle>
			<p className={`${styles.lead} reveal`}>{t.lead}</p>
			<ul className={styles.pillars}>
				{t.pillars.map((pillar, index) => (
					<li
						key={pillar.title}
						className={`${styles.pillar} corners reveal`}
						style={{ '--i': index } as React.CSSProperties}
					>
						<h3 className={styles.pillarTitle}>{pillar.title}</h3>
						<p>{pillar.text}</p>
					</li>
				))}
			</ul>
		</section>
	)
}
