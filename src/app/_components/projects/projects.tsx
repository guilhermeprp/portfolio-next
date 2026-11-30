'use client'
import styles from './projects.module.css'
import { useState, useEffect, useRef } from 'react'
import type { Dictionary } from '@/language/dictionaries'
import { useFinePointer } from '@/shared/hooks/use-fine-pointer'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'
import { useSpringPoint } from '@/shared/hooks/use-spring-point'
import { PROJECTS, type ProjectData } from './projects-data'
import { ProjectStack } from './project-stack'
import { ProjectShot } from './project-shot'
import { GITHUB_URL } from '@/config/site'
import { SectionTitle } from '../section-title'

// Molas sem overshoot, suavizadas a partir do quickTo + power3 que existia antes (Fase 3).
const MODAL_SPRING = { stiffness: 100, damping: 20, mass: 1 }
const CURSOR_SPRING = { stiffness: 250, damping: 31.6, mass: 1 }
const LABEL_SPRING = { stiffness: 300, damping: 34.6, mass: 1 }

export default function Projects({ t }: { t: Dictionary['projects'] }) {
	const [modal, setModal] = useState({ active: false, index: 0 })
	// As imagens só entram no DOM no primeiro hover real (mouse): quem não passa o mouse (celular) nunca as baixa.
	const [armed, setArmed] = useState(false)
	const { active, index } = modal
	const reduced = usePrefersReducedMotion()
	// Mouse: modal que segue o ponteiro. Toque: pilha de cards. O primeiro render (servidor e hidratação) é sempre o de toque.
	const fine = useFinePointer()

	const { attach: attachModal, moveTo: moveModal, jumpTo: jumpModal } = useSpringPoint(MODAL_SPRING)
	const { attach: attachCursor, moveTo: moveCursor, jumpTo: jumpCursor } = useSpringPoint(CURSOR_SPRING)
	const { attach: attachLabel, moveTo: moveLabel, jumpTo: jumpLabel } = useSpringPoint(LABEL_SPRING)

	// Posição inicial: centro da viewport (igual ao top/left 50% de antes).
	useEffect(() => {
		const cx = window.innerWidth / 2
		const cy = window.innerHeight / 2
		jumpModal(cx, cy)
		jumpCursor(cx, cy)
		jumpLabel(cx, cy)
	}, [jumpModal, jumpCursor, jumpLabel])

	const moveItems = (x: number, y: number) => {
		if (reduced) {
			jumpModal(x, y)
			jumpCursor(x, y)
			jumpLabel(x, y)
		} else {
			moveModal(x, y)
			moveCursor(x, y)
			moveLabel(x, y)
		}
	}
	// Arma as imagens no primeiro movimento sobre a seção, antes do hover num projeto, para já estarem baixadas.
	const arm = () => {
		if (!armed && fine) setArmed(true)
	}
	// Sem x e y o modal só abre ou fecha, sem sair de onde está (usado ao perder o foco).
	const manageModal = (active: boolean, index: number, x?: number, y?: number) => {
		arm()
		if (x !== undefined && y !== undefined) moveItems(x, y)
		setModal({ active, index })
	}

	return (
		<section
			id="projects"
			aria-labelledby="projects-title"
			onMouseMove={(e) => {
				arm()
				moveItems(e.clientX, e.clientY)
			}}
			data-pointer={fine ? 'fine' : 'touch'}
			className={styles.projects}
		>
			<SectionTitle id="projects-title" chapter={t.chapter} className={styles.title}>
				{t.title}
			</SectionTitle>
			<div className={styles.body}>
				{fine ? (
					<ul className={styles.list}>
						{PROJECTS.map((project: ProjectData, index) => (
							<Project
								index={index}
								title={t.items[project.id].title}
								kind={t.items[project.id].kind}
								url={project.url}
								linkNote={project.linkNote}
								newTab={t.newTab}
								manageModal={manageModal}
								key={project.id}
							/>
						))}
					</ul>
				) : (
					<ProjectStack t={t} />
				)}
			</div>
			<a
				href={GITHUB_URL}
				target="_blank"
				rel="noopener noreferrer"
				className={`${styles.more} reveal press`}
			>
				{t.moreWork}
				<span aria-hidden="true" className="ml-1.5">
					↗
				</span>
				<span className="sr-only"> {t.newTab}</span>
			</a>
			{fine && (
				<>
					{/* Decorativo: a linha já é um link com o nome do projeto. */}
					<div aria-hidden="true" ref={attachModal} className={styles.follow}>
						<div data-active={active} className={styles.modalContainer}>
							<div style={{ transform: `translateY(${index * -100}%)` }} className={styles.modalSlider}>
								{PROJECTS.map((project, index) => {
									const { id, base, w, h, color } = project
									return (
										<div className={styles.modal} style={{ backgroundColor: color }} key={`modal_${index}`}>
											{armed && <ProjectShot base={base} w={w} h={h} alt={t.items[id].alt} />}
										</div>
									)
								})}
							</div>
						</div>
					</div>
					<div ref={attachCursor} className={styles.follow}>
						<div aria-hidden="true" data-active={active} className={styles.cursor}></div>
					</div>
					<div ref={attachLabel} className={styles.follow}>
						<div aria-hidden="true" data-active={active} className={styles.cursorLabel}>
							{(PROJECTS[index] as ProjectData).linkNote ? t.viewCode : t.view}
						</div>
					</div>
				</>
			)}
		</section>
	)
}

function Project({
	index,
	title,
	kind,
	url,
	linkNote,
	newTab,
	manageModal,
}: {
	index: number
	title: string
	kind: string
	url: string
	linkNote?: string
	newTab: string
	manageModal: (active: boolean, index: number, x?: number, y?: number) => void
}): React.JSX.Element {
	const row = useRef<HTMLLIElement>(null)
	// Só fecha no blur o modal que o próprio foco abriu; o hover/clique do mouse não é desfeito por um blur.
	const openedByFocus = useRef(false)
	// Teclado: o foco faz o papel do hover e abre o modal no centro da linha.
	const onFocus = (link: HTMLElement) => {
		if (!row.current || !link.matches(':focus-visible')) return
		openedByFocus.current = true
		const rect = row.current.getBoundingClientRect()
		manageModal(true, index, rect.left + rect.width / 2, rect.top + rect.height / 2)
	}
	const onBlur = () => {
		if (!openedByFocus.current) return
		openedByFocus.current = false
		manageModal(false, index)
	}
	return (
		<li
			ref={row}
			onMouseEnter={(e) => {
				manageModal(true, index, e.clientX, e.clientY)
			}}
			onMouseLeave={(e) => {
				manageModal(false, index, e.clientX, e.clientY)
			}}
			style={{ '--i': Math.min(index, 5) } as React.CSSProperties}
			className={`${styles.project} reveal`}
		>
			<h3>
				{/* A área clicável é a linha toda (::after do link); o deslocamento do hover fica no span, pois transform no h3 mudaria o bloco de referência dela. */}
				<a
					href={url}
					target="_blank"
					rel="noopener noreferrer"
					className={styles.link}
					onFocus={(e) => onFocus(e.currentTarget)}
					onBlur={onBlur}
				>
					<span className={styles.name}>{title}</span>
					<span className="sr-only">
						{linkNote ? ` (${linkNote})` : ''} {newTab}
					</span>
				</a>
			</h3>
			<p>{kind}</p>
		</li>
	)
}
