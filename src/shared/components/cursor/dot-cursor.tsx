'use client'

import { useEffect, useRef } from 'react'
import { useFinePointer } from '@/shared/hooks/use-fine-pointer'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'
import styles from './dot-cursor.module.css'

const TEXT_FIELDS = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
const INTERACTIVE = 'a, button, [role="button"], label, summary'
const LABEL_HOLDER = '[data-cursor-label]'

// Cursor único do site: um ponto que substitui a seta. Só com mouse, sem reduced-motion e fora do alto contraste (lá o
// navegador pintaria o ponto com a cor do fundo); no resto, o cursor do sistema.
// O servidor e a hidratação não renderizam nada (os hooks começam em false).
export function DotCursor() {
	const fine = useFinePointer()
	const reduced = usePrefersReducedMotion()
	const forcedColors = useMediaQuery('(forced-colors: active)')
	return fine && !reduced && !forcedColors ? <Dot /> : null
}

function Dot() {
	const dot = useRef<HTMLDivElement>(null)
	const pill = useRef<HTMLDivElement>(null)
	const pillText = useRef<HTMLSpanElement>(null)

	useEffect(() => {
		const dotEl = dot.current
		const pillEl = pill.current
		const textEl = pillText.current
		if (!dotEl || !pillEl || !textEl) return
		const html = document.documentElement
		let x = 0
		let y = 0
		let frame = 0

		// A posição vai direto para o estilo, uma vez por quadro: sem atraso e sem re-render.
		const paint = () => {
			frame = 0
			const move = `translate3d(${x}px, ${y}px, 0)`
			dotEl.style.transform = move
			pillEl.style.transform = move
		}

		const show = (visible: boolean) => {
			dotEl.dataset.visible = String(visible)
			pillEl.dataset.visible = String(visible)
		}

		// Toque não tem cursor. Caneta pairando conta como mouse: a seta já está escondida e ela precisa ver o ponto.
		const onMove = (e: PointerEvent) => {
			if (e.pointerType === 'touch') return
			x = e.clientX
			y = e.clientY
			// A seta só some depois do primeiro movimento: até lá o visitante não fica sem cursor.
			if (!html.hasAttribute('data-cursor')) html.setAttribute('data-cursor', '')
			if (dotEl.dataset.visible !== 'true') show(true)
			if (!frame) frame = requestAnimationFrame(paint)
		}

		// Estado do alvo: rótulo (linha de projeto), campo de texto (o ponto some), link/botão (o ponto cresce).
		const classify = (target: Element) => {
			const label = target.closest<HTMLElement>(LABEL_HOLDER)?.dataset.cursorLabel
			if (label) {
				if (textEl.textContent !== label) textEl.textContent = label
				pillEl.dataset.active = 'true'
			} else {
				pillEl.dataset.active = 'false'
			}
			dotEl.dataset.state = target.closest(TEXT_FIELDS)
				? 'text'
				: label
					? 'label'
					: target.closest(INTERACTIVE)
						? 'link'
						: ''
		}
		const onOver = (e: PointerEvent) => {
			if (e.pointerType !== 'touch' && e.target instanceof Element) classify(e.target)
		}
		// Rolar com o mouse parado troca o que está sob ele sem pointerover em todo navegador: reclassifica uma vez por quadro.
		let scrollFrame = 0
		const onScroll = () => {
			if (scrollFrame || dotEl.dataset.visible !== 'true') return
			scrollFrame = requestAnimationFrame(() => {
				scrollFrame = 0
				const target = document.elementFromPoint(x, y)
				if (target) classify(target)
			})
		}

		// Saiu da janela: relatedTarget nulo.
		const onOut = (e: PointerEvent) => {
			if (!e.relatedTarget) show(false)
		}

		document.addEventListener('pointermove', onMove, { passive: true })
		document.addEventListener('pointerover', onOver, { passive: true })
		document.addEventListener('pointerout', onOut, { passive: true })
		window.addEventListener('scroll', onScroll, { passive: true })
		return () => {
			document.removeEventListener('pointermove', onMove)
			document.removeEventListener('pointerover', onOver)
			document.removeEventListener('pointerout', onOut)
			window.removeEventListener('scroll', onScroll)
			cancelAnimationFrame(frame)
			cancelAnimationFrame(scrollFrame)
			html.removeAttribute('data-cursor')
		}
	}, [])

	// O elemento de fora leva a posição; o de dentro cresce e encolhe por scale, sem disputar o mesmo transform.
	return (
		<>
			<div ref={dot} aria-hidden="true" data-cursor-dot data-visible="false" className={styles.dot}>
				<span />
			</div>
			<div
				ref={pill}
				aria-hidden="true"
				data-cursor-label-pill
				data-visible="false"
				data-active="false"
				className={styles.pill}
			>
				<span ref={pillText} className={styles.bubble} />
			</div>
		</>
	)
}
