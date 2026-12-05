import type { Dictionary } from '@/language/dictionaries'
import styles from './about.module.css'
import { AboutSigil } from './about-sigils'
import { AboutSpotlight } from './about-spotlight'
import { SectionTitle } from './section-title'

export function About({ t }: { t: Dictionary['about'] }): React.JSX.Element {
	return (
		<section id="about" aria-labelledby="about-title" className={styles.section}>
			<SectionTitle id="about-title" chapter={t.chapter}>
				{t.title}
			</SectionTitle>
			<p className={`${styles.lead} turn-page`}>{t.lead}</p>
			<div className={styles.grid}>
				<ul className={styles.pillars}>
					{t.pillars.map((pillar) => (
						<li key={pillar.title} className={`${styles.pillar} turn-card`}>
							<div className={styles.rubric} aria-hidden="true">
								<span className={styles.element}>{pillar.element}</span>
								<AboutSigil name={pillar.sigil} />
							</div>
							<h3 className={styles.pillarTitle}>{pillar.title}</h3>
							<p>{pillar.text}</p>
						</li>
					))}
				</ul>
				<AboutSpotlight />
			</div>
		</section>
	)
}
