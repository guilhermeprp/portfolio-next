import { useState } from 'react'
import type { Dictionary } from '@/language/dictionaries'
import { ProjectShot } from './project-shot'
import { PROJECTS } from './projects-data'
import styles from './project-accordion.module.css'

// Acordeão para toque: um print aberto por vez; o botão ocupa a linha inteira (alvo de toque grande).
export function ProjectAccordion({ t }: { t: Dictionary['projects'] }) {
	const [openId, setOpenId] = useState<string | null>(null)
	// O print só entra no DOM na primeira abertura e fica depois, para o fechamento animar sem piscar.
	const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set())

	const toggle = (id: string) => {
		const opening = openId !== id
		setOpenId(opening ? id : null)
		if (opening) setLoaded((prev) => new Set(prev).add(id))
	}

	return (
		<ul className={styles.list}>
			{PROJECTS.map((project) => {
				const { id, color } = project
				const { title, alt } = t.items[id]
				const open = openId === id
				const panelId = `project-panel-${id}`
				return (
					<li key={id} className={styles.row} data-open={open}>
						<h3>
							<button type="button" className={styles.trigger} aria-expanded={open} aria-controls={panelId} onClick={() => toggle(id)}>
								<span className={styles.title}>{title}</span>
								<span className={styles.role}>{t.role}</span>
								<span className={styles.icon} aria-hidden="true" />
							</button>
						</h3>
						<div id={panelId} role="region" aria-label={title} className={styles.panel}>
							<div className={styles.panelInner}>
								<div className={styles.shot} style={{ backgroundColor: color }}>
									{loaded.has(id) && <ProjectShot base={project.base} w={project.w} h={project.h} alt={alt} />}
								</div>
							</div>
						</div>
					</li>
				)
			})}
		</ul>
	)
}
