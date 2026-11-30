'use client'
import type { Dictionary } from '@/language/dictionaries'
import { PROJECTS } from './projects-data'
import { ProjectStackCard } from './project-stack-card'
import { useStackScrub } from './use-stack-scrub'
import styles from './project-stack.module.css'

// Sem JS, o servidor entrega os cards fechados (estado inicial do scrub): esta regra abre todos.
const NO_JS_CSS = '[data-scrub-card]{--p:1 !important}[data-scrub-body]{grid-template-rows:1fr !important}'

// Pilha de cards para toque: abrem um de cada vez conforme o progresso do scroll (ver use-stack-scrub).
export function ProjectStack({ t }: { t: Dictionary['projects'] }) {
	const { progress, headerRef } = useStackScrub(PROJECTS.length)
	return (
		<div className={styles.root}>
			<noscript>
				<style>{NO_JS_CSS}</style>
			</noscript>
			<ul className={styles.stack} style={{ '--count': PROJECTS.length } as React.CSSProperties}>
				{PROJECTS.map((project, i) => (
					<ProjectStackCard
						key={project.id}
						project={project}
						item={t.items[project.id]}
						role={t.role}
						index={String(i + 1).padStart(2, '0')}
						exploreLabel={t.explore}
						newTabLabel={t.newTab}
						progress={progress[i]}
						headerRef={headerRef(i)}
					/>
				))}
			</ul>
		</div>
	)
}
