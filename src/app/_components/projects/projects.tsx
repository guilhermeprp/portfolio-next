'use client'
import styles from './projects.module.css'
import { useState, useEffect, useId, useRef } from 'react'
import { m, type Variants, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import type { Dictionary } from '@/language/dictionaries'
import { useFinePointer } from '@/shared/hooks/use-fine-pointer'
import { PROJECTS } from './projects-data'
import { ProjectStack } from './project-stack'
import { ProjectShot } from './project-shot'
import { GITHUB_URL } from '@/config/site'

const scaleAnimation: Variants = {
	initial: { scale: 0, x: '-50%', y: '-50%' },
	enter: { scale: 1, x: '-50%', y: '-50%', transition: { duration: 0.4, ease: [0.76, 0, 0.24, 1] } },
	closed: { scale: 0, x: '-50%', y: '-50%', transition: { duration: 0.4, ease: [0.32, 0, 0.67, 0] } },
}

// Molas sem overshoot, suavizadas a partir do quickTo + power3 que existia antes (Fase 3).
const MODAL_SPRING = { stiffness: 100, damping: 20, mass: 1 }
const CURSOR_SPRING = { stiffness: 250, damping: 31.6, mass: 1 }
const LABEL_SPRING = { stiffness: 300, damping: 34.6, mass: 1 }

export default function Projects({ t }: { t: Dictionary['projects'] }) {
	const [modal, setModal] = useState({ active: false, index: 0 })
	// As imagens só entram no DOM no primeiro hover real (mouse): quem não passa o mouse (celular) nunca as baixa.
	const [armed, setArmed] = useState(false)
	const { active, index } = modal
	const reduced = useReducedMotion()
	// Mouse: modal que segue o ponteiro. Toque: pilha de cards. O primeiro render (servidor e hidratação) é sempre o de toque.
	const fine = useFinePointer()

	const targetX = useMotionValue(0)
	const targetY = useMotionValue(0)

	const modalX = useSpring(targetX, MODAL_SPRING)
	const modalY = useSpring(targetY, MODAL_SPRING)
	const cursorX = useSpring(targetX, CURSOR_SPRING)
	const cursorY = useSpring(targetY, CURSOR_SPRING)
	const labelX = useSpring(targetX, LABEL_SPRING)
	const labelY = useSpring(targetY, LABEL_SPRING)

	useEffect(() => {
		// Posição inicial: centro da viewport (igual ao top/left 50% de antes).
		const cx = window.innerWidth / 2
		const cy = window.innerHeight / 2
		targetX.set(cx)
		targetY.set(cy)
		for (const v of [modalX, cursorX, labelX]) v.jump(cx)
		for (const v of [modalY, cursorY, labelY]) v.jump(cy)
	}, [targetX, targetY, modalX, modalY, cursorX, cursorY, labelX, labelY])

	const moveItems = (x: number, y: number) => {
		targetX.set(x)
		targetY.set(y)
		if (reduced) {
			for (const v of [modalX, cursorX, labelX]) v.jump(x)
			for (const v of [modalY, cursorY, labelY]) v.jump(y)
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
			className={styles.projects}
		>
			<h2 id="projects-title" className="sr-only">
				{t.title}
			</h2>
			<div className={styles.body}>
				{fine ? (
					PROJECTS.map((project, index) => {
						return (
							<Project
								index={index}
								title={t.items[project.id].title}
								alt={t.items[project.id].alt}
								role={t.role}
								manageModal={manageModal}
								key={project.id}
							/>
						)
					})
				) : (
					<ProjectStack t={t} />
				)}
			</div>
			<a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
				<p>
					{t.moreWork}
					<span className="sr-only"> {t.newTab}</span>
				</p>
			</a>
			{fine && (
				<>
					{/* Decorativo: o print de cada projeto já é descrito na própria linha (aria-describedby). */}
					<m.div aria-hidden="true" style={{ x: modalX, y: modalY }} className={styles.follow}>
						<m.div
							variants={scaleAnimation}
							initial="initial"
							animate={active ? 'enter' : 'closed'}
							className={styles.modalContainer}
						>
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
						</m.div>
					</m.div>
					<m.div style={{ x: cursorX, y: cursorY }} className={styles.follow}>
						<m.div
							aria-hidden="true"
							className={styles.cursor}
							variants={scaleAnimation}
							initial="initial"
							animate={active ? 'enter' : 'closed'}
						></m.div>
					</m.div>
					<m.div style={{ x: labelX, y: labelY }} className={styles.follow}>
						<m.div
							aria-hidden="true"
							className={styles.cursorLabel}
							variants={scaleAnimation}
							initial="initial"
							animate={active ? 'enter' : 'closed'}
						>
							{t.view}
						</m.div>
					</m.div>
				</>
			)}
		</section>
	)
}

function Project({
	index,
	title,
	alt,
	role,
	manageModal,
}: {
	index: number
	title: string
	alt: string
	role: string
	manageModal: (active: boolean, index: number, x?: number, y?: number) => void
}): React.JSX.Element {
	const id = useId()
	// Só fecha no blur o modal que o próprio foco abriu; o hover/clique do mouse não é desfeito por um blur.
	const openedByFocus = useRef(false)
	// Teclado: o foco faz o papel do hover e abre o modal no centro da linha.
	const onFocus = (el: HTMLElement) => {
		if (!el.matches(':focus-visible')) return
		openedByFocus.current = true
		const rect = el.getBoundingClientRect()
		manageModal(true, index, rect.left + rect.width / 2, rect.top + rect.height / 2)
	}
	const onBlur = () => {
		if (!openedByFocus.current) return
		openedByFocus.current = false
		manageModal(false, index)
	}
	return (
		<div
			tabIndex={0}
			role="group"
			aria-labelledby={`${id}-title`}
			aria-describedby={`${id}-alt`}
			onMouseEnter={(e) => {
				manageModal(true, index, e.clientX, e.clientY)
			}}
			onMouseLeave={(e) => {
				manageModal(false, index, e.clientX, e.clientY)
			}}
			onFocus={(e) => onFocus(e.currentTarget)}
			onBlur={onBlur}
			className={styles.project}
		>
			<h3 id={`${id}-title`}>{title}</h3>
			<p>{role}</p>
			<span id={`${id}-alt`} className="sr-only">
				{alt}
			</span>
		</div>
	)
}
