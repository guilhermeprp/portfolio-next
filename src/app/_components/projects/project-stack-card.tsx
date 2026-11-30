'use client'
import { useSyncExternalStore } from 'react'
import type { Dictionary } from '@/language/dictionaries'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'
import type { ProjectData } from './projects-data'
import { ProjectShot } from './project-shot'
import type { StackScrub } from './use-stack-scrub'
import styles from './project-stack.module.css'

type Props = {
	project: ProjectData
	item: Dictionary['projects']['items'][ProjectData['id']]
	role: string
	index: string
	exploreLabel: string
	newTabLabel: string
	scrub: StackScrub
	position: number
}

// As cores e a opacidade do conteúdo derivam de --p (CSS); só a altura do corpo usa um valor próprio, pois fr não entra em calc().
// O scrub escreve --p e a altura direto no DOM; aqui ficam só os valores iniciais (também o que o servidor entrega).
export function ProjectStackCard({
	project,
	item,
	role,
	index,
	exploreLabel,
	newTabLabel,
	scrub,
	position,
}: Props) {
	const { url, linkNote } = project
	const { title, description } = item
	const initialProgress = scrub.initialProgress(position)
	const style = { '--p': initialProgress } as React.CSSProperties
	const reduced = usePrefersReducedMotion()
	// O servidor e a hidratação usam true (também o caso sem JS); depois só re-renderiza ao cruzar o limiar.
	const interactive = useSyncExternalStore(
		scrub.subscribe,
		() => reduced || scrub.isInteractive(position),
		() => true,
	)
	// O print só é montado quando o card começa a abrir (o 01 já vem aberto): quem não rola até os projetos baixa no máximo um, e só com lazy.
	const opened = useSyncExternalStore(
		scrub.subscribe,
		() => scrub.isOpened(position),
		() => position === 0,
	)
	const shot = <ProjectShot base={project.base} w={project.w} h={project.h} alt={item.alt} lazy />

	return (
		<li ref={scrub.cardRef(position)} className={styles.card} style={style} data-scrub-card>
			<div className={styles.bar} aria-hidden="true" />
			<h3 ref={scrub.headerRef(position)} className={styles.header}>
				<span className={styles.title}>{title}</span>
				<span className={styles.index} aria-hidden="true">
					{index}
				</span>
			</h3>
			<div
				ref={scrub.bodyRef(position)}
				className={styles.body}
				style={{ gridTemplateRows: `${initialProgress}fr` }}
				data-scrub-body
			>
				<div className={styles.bodyInner}>
					<p className={styles.role}>{role}</p>
					<p className={styles.description}>{description}</p>
					<div className={styles.shot} style={{ backgroundColor: project.color }}>
						{opened || reduced ? shot : <noscript>{shot}</noscript>}
						<a
							href={url}
							className={styles.explore}
							data-interactive={interactive}
							tabIndex={interactive ? undefined : -1}
							target="_blank"
							rel="noopener noreferrer"
						>
							<span className={styles.exploreLabel}>
								{exploreLabel}
								<span className="sr-only">
									: {title}
									{linkNote ? ` (${linkNote})` : ''} {newTabLabel}
								</span>
							</span>
							<svg className={styles.exploreIcon} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
								<circle cx="16" cy="16" r="16" fill="#fff" />
								<path
									d="M11 21L21 11M13 11h8v8"
									fill="none"
									stroke="#b0022f"
									strokeWidth="2"
									strokeLinecap="round"
									strokeLinejoin="round"
								/>
							</svg>
						</a>
					</div>
				</div>
			</div>
		</li>
	)
}
