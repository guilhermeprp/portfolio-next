import type { Dictionary } from '@/language/dictionaries'
import { SectionTitle } from '../section-title'
import styles from './experience.module.css'

const toTasks = (description: string) =>
	description
		.split('\n')
		.map((task) => task.trim())
		.filter(Boolean)

export function Experience({ t }: { t: Dictionary['experience'] }) {
	// Do mais recente para o mais antigo; o primeiro é o emprego atual.
	const items = [...t.items].reverse()
	return (
		<section id="experience" aria-labelledby="experience-title" className={styles.section}>
			<SectionTitle id="experience-title" chapter={t.chapter} className={styles.heading}>
				{t.title}
			</SectionTitle>
			<div className={styles.timeline}>
				<div aria-hidden="true" className={styles.trail} />
				<ol className={styles.list}>
					{items.map((item, index) => (
						<li key={item.id} className={styles.card} data-current={index === 0 || undefined}>
							{/* A bolinha fica no <li>, que não se move: só o corpo do card (.body) gira com a rolagem. */}
							<span aria-hidden="true" className={styles.ball}>
								{index === 0 && <span className={styles.orbit} />}
							</span>
							<div className={`${styles.body} corners turn-card`}>
								<p className={styles.badge}>{item.position}</p>
								<h3 className={styles.company}>{item.title}</h3>
								<ul className={styles.tasks}>
									{toTasks(item.description).map((task, taskIndex) => (
										// A chave é o índice: com o texto como chave, o payload RSC repetiria a frase inteira em cada <li>.
										<li key={taskIndex}>{task}</li>
									))}
								</ul>
								<p className={styles.dates}>
									{item.startDate} - {item.endDate}
								</p>
							</div>
						</li>
					))}
				</ol>
			</div>
		</section>
	)
}
