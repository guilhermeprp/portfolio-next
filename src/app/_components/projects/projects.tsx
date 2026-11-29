'use client';
import styles from './projects.module.css'
import { useState, useEffect } from 'react';
import { m, type Variants, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import Image from 'next/image';
import type { Dictionary } from '@/language/dictionaries';

const PROJECTS = [
	{ id: "ailos", src: "ailos.png", color: "#c0c9d2" },
	{ id: "stf", src: "stf-site.png", color: "#d7d7d7" },
	{ id: "agileContent", src: "agile-content-site.png", color: "#383431" },
	{ id: "unipHc", src: "unip-hc.png", color: "#F2F2F2" },
	{ id: "genshin", src: "genshin-dmg-site.png", color: "#383632" },
	{ id: "pokemon", src: "show-off-site.png", color: "#3c4547" },
] as const satisfies readonly { id: keyof Dictionary['projects']['items']; src: string; color: string }[]

const scaleAnimation: Variants = {
	initial: { scale: 0, x: "-50%", y: "-50%" },
	enter: { scale: 1, x: "-50%", y: "-50%", transition: { duration: 0.4, ease: [0.76, 0, 0.24, 1] } },
	closed: { scale: 0, x: "-50%", y: "-50%", transition: { duration: 0.4, ease: [0.32, 0, 0.67, 0] } }
}

// Molas sem overshoot, suavizadas a partir do quickTo + power3 que existia antes (Fase 3).
const MODAL_SPRING = { stiffness: 100, damping: 20, mass: 1 }
const CURSOR_SPRING = { stiffness: 250, damping: 31.6, mass: 1 }
const LABEL_SPRING = { stiffness: 300, damping: 34.6, mass: 1 }

export default function Projects({ t }: { t: Dictionary['projects'] }) {

	const [modal, setModal] = useState({ active: false, index: 0 });
	const { active, index } = modal;
	const reduced = useReducedMotion();

	const targetX = useMotionValue(0);
	const targetY = useMotionValue(0);

	const modalX = useSpring(targetX, MODAL_SPRING);
	const modalY = useSpring(targetY, MODAL_SPRING);
	const cursorX = useSpring(targetX, CURSOR_SPRING);
	const cursorY = useSpring(targetY, CURSOR_SPRING);
	const labelX = useSpring(targetX, LABEL_SPRING);
	const labelY = useSpring(targetY, LABEL_SPRING);

	useEffect(() => {
		// Posição inicial: centro da viewport (igual ao top/left 50% de antes).
		const cx = window.innerWidth / 2;
		const cy = window.innerHeight / 2;
		targetX.set(cx);
		targetY.set(cy);
		for (const v of [modalX, cursorX, labelX]) v.jump(cx);
		for (const v of [modalY, cursorY, labelY]) v.jump(cy);
	}, [targetX, targetY, modalX, modalY, cursorX, cursorY, labelX, labelY])

	const moveItems = (x: number, y: number) => {
		targetX.set(x);
		targetY.set(y);
		if (reduced) {
			for (const v of [modalX, cursorX, labelX]) v.jump(x);
			for (const v of [modalY, cursorY, labelY]) v.jump(y);
		}
	}
	const manageModal = (active: boolean, index: number, x: number, y: number) => {
		moveItems(x, y);
		setModal({ active, index });
	}

	return (
		<article onMouseMove={(e) => { moveItems(e.clientX, e.clientY) }} className={styles.projects}>
			<div className={styles.body}>
				{
					PROJECTS.map((project, index) => {
						return <Project index={index} title={t.items[project.id].title} role={t.role} manageModal={manageModal} key={project.id} />
					})
				}
			</div>
			<button>
				<p>{t.moreWork}</p>
			</button>
			<>
				<m.div style={{ x: modalX, y: modalY }} className={styles.follow}>
					<m.div variants={scaleAnimation} initial="initial" animate={active ? "enter" : "closed"} className={styles.modalContainer}>
						<div style={{ transform: `translateY(${index * -100}%)` }} className={styles.modalSlider}>
							{
								PROJECTS.map((project, index) => {
									const { id, src, color } = project
									return <div className={styles.modal} style={{ backgroundColor: color }} key={`modal_${index}`}>
										<Image
											src={`/assets/image/applications/${src}`}
											width={1020}
											height={600}
											alt={t.items[id].alt}
											fetchPriority="low"
										/>
									</div>
								})
							}
						</div>
					</m.div>
				</m.div>
				<m.div style={{ x: cursorX, y: cursorY }} className={styles.follow}>
					<m.div className={styles.cursor} variants={scaleAnimation} initial="initial" animate={active ? "enter" : "closed"}></m.div>
				</m.div>
				<m.div style={{ x: labelX, y: labelY }} className={styles.follow}>
					<m.div className={styles.cursorLabel} variants={scaleAnimation} initial="initial" animate={active ? "enter" : "closed"}>{t.view}</m.div>
				</m.div>
			</>
		</article>
	)
}


function Project({ index, title, role, manageModal }: {
	index: number,
	title: string,
	role: string,
	manageModal: (active: boolean, index: number, x: number, y: number) => void
}): React.JSX.Element {
	return (
		<div onMouseEnter={(e) => { manageModal(true, index, e.clientX, e.clientY) }} onMouseLeave={(e) => { manageModal(false, index, e.clientX, e.clientY) }} className={styles.project}>
			<h2>{title}</h2>
			<p>{role}</p>
		</div>
	);
}
