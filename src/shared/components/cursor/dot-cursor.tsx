'use client'

import { useEffect, useRef } from 'react'
import { useFinePointer } from '@/shared/hooks/use-fine-pointer'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'
import styles from './dot-cursor.module.css'

const TEXT_FIELDS = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
const INTERACTIVE = 'a, button, [role="button"], label, summary'

type CursorState = '' | 'link' | 'text' | 'label'

// Cursor único do site: um ponto que substitui a seta e, sobre links, vira uma lente que inverte as cores.
// Só com mouse, sem reduced-motion e fora do alto contraste (lá o navegador pintaria o ponto com a cor do fundo);
// no resto, o cursor do sistema. O servidor e a hidratação não renderizam nada (os hooks começam em false).
export function DotCursor() {
	const fine = useFinePointer()
	const reduced = usePrefersReducedMotion()
	const forcedColors = useMediaQuery('(forced-colors: active)')
	return fine && !reduced && !forcedColors ? <Dot /> : null
}

function Dot() {
	const dot = useRef<HTMLDivElement>(null)
	const lens = useRef<HTMLDivElement>(null)
	const bubble = useRef<HTMLDivElement>(null)
	const bubbleText = useRef<HTMLSpanElement>(null)

	useEffect(() => {
		const dotEl = dot.current
		const lensEl = lens.current
		const bubbleEl = bubble.current
		const textEl = bubbleText.current
		if (!dotEl || !lensEl || !bubbleEl || !textEl) return
		const html = document.documentElement
		let x = 0
		let y = 0
		let frame = 0

		// A posição vai direto para o estilo, uma vez por quadro: sem atraso e sem re-render.
		const paint = () => {
			frame = 0
			const move = `translate3d(${x}px, ${y}px, 0)`
			dotEl.style.transform = move
			lensEl.style.transform = move
			bubbleEl.style.transform = move
		}

		const show = (visible: boolean) => {
			dotEl.dataset.visible = String(visible)
			lensEl.dataset.visible = String(visible)
			bubbleEl.dataset.visible = String(visible)
		}

		const setState = (state: CursorState) => {
			dotEl.dataset.state = state
			lensEl.dataset.state = state
			bubbleEl.dataset.state = state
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

		// Campo de texto: o ponto some e volta o cursor do sistema. Peça com data-cursor-label (linhas de Projetos): o
		// ponto vira uma bola com o rótulo, que vale mais que a lente do link que a linha contém. Link ou botão: a lente
		// abre, exceto onde a própria peça reage ao mouse (data-cursor-plain, como o grimório): ali fica só o ponto.
		const classify = (target: Element) => {
			const label = target.closest<HTMLElement>('[data-cursor-label]')?.dataset.cursorLabel
			if (target.closest(TEXT_FIELDS)) return setState('text')
			if (label) {
				if (textEl.textContent !== label) textEl.textContent = label
				return setState('label')
			}
			if (target.closest('[data-cursor-plain]')) return setState('')
			setState(target.closest(INTERACTIVE) ? 'link' : '')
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

	// Três elementos soltos no body: a lente precisa do próprio mix-blend-mode para misturar com a página (dentro de
	// um pai com transform ela só misturaria com o pai). Em cada um, o de fora leva a posição e o de dentro o scale.
	return (
		<>
			<div ref={lens} aria-hidden="true" data-cursor-lens data-visible="false" className={styles.lens}>
				<span />
			</div>
			<div ref={bubble} aria-hidden="true" data-cursor-bubble data-visible="false" className={styles.bubble}>
				<span>
					<span ref={bubbleText} />
				</span>
			</div>
			<div ref={dot} aria-hidden="true" data-cursor-dot data-visible="false" className={styles.dot}>
				<span />
			</div>
		</>
	)
}
