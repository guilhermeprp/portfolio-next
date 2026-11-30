import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'

// O card 01 já vem aberto; o 02 começa a abrir assim que o cabeçalho dele aparece inteiro no pé da viewport.
const NEXT_OPEN_AT = 1
// O botão só entra na ordem de tabulação e recebe toque quando o card está praticamente aberto.
const INTERACTIVE_FROM = 0.95

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

// Estado do scrub fora do React: o progresso (0 a 1) de cada card vai direto para o DOM (--p e a altura do corpo), então o
// React não re-renderiza durante o scroll. Só os limiares abaixo viram estado, e só quando são cruzados.
function createStackStore(count: number) {
	const progress: number[] = Array.from({ length: count }, (_, i) => (i === 0 ? 1 : 0))
	const interactive = progress.map((p) => p >= INTERACTIVE_FROM)
	const opened = progress.map((p) => p > 0)
	const cards: (HTMLElement | null)[] = Array(count).fill(null)
	const bodies: (HTMLElement | null)[] = Array(count).fill(null)
	const headers: (HTMLElement | null)[] = Array(count).fill(null)
	const listeners = new Set<() => void>()

	const refSetter = (list: (HTMLElement | null)[], i: number) => (el: HTMLElement | null) => {
		list[i] = el
	}
	const cardRefs = progress.map((_, i) => refSetter(cards, i))
	const bodyRefs = progress.map((_, i) => refSetter(bodies, i))
	const headerRefs = progress.map((_, i) => refSetter(headers, i))

	const setProgress = (i: number, p: number) => {
		if (progress[i] === p) return false
		progress[i] = p
		cards[i]?.style.setProperty('--p', String(p))
		if (bodies[i]) bodies[i].style.gridTemplateRows = `${p}fr`
		const nowInteractive = p >= INTERACTIVE_FROM
		const nowOpened = opened[i] || p > 0
		const crossed = nowInteractive !== interactive[i] || nowOpened !== opened[i]
		interactive[i] = nowInteractive
		opened[i] = nowOpened
		return crossed
	}

	// Um card de cada vez: cada etapa dura, em pixels de scroll, a altura de um card aberto (mais o gap). Assim o cabeçalho
	// do card que abre fica praticamente parado na tela enquanto o corpo cresce abaixo dele, a abertura acompanha o dedo 1:1
	// e as etapas não se sobrepõem. O progresso só depende do cabeçalho do card 02, cuja posição é fixa (o card 01 está sempre aberto).
	const update = () => {
		const header = headers[1]
		const stack = header?.parentElement?.parentElement
		if (!header || !stack) return
		const { bottom } = header.getBoundingClientRect()
		const step = stack.getBoundingClientRect().height / count
		const scrolled = window.innerHeight * NEXT_OPEN_AT - bottom
		let crossed = false
		for (let i = 1; i < count; i++) {
			if (setProgress(i, clamp01(scrolled / step - (i - 1)))) crossed = true
		}
		if (crossed) listeners.forEach((notify) => notify())
	}

	// Reserva exata da pilha: a soma real das alturas dos cabeçalhos (títulos de 2 linhas deixam o cabeçalho mais alto) vai para
	// --heads-h na pilha. O cabeçalho não muda com a abertura do card, só com a largura e a fonte, que o ResizeObserver cobre.
	const measureHeads = () => {
		const stack = headers[0]?.parentElement?.parentElement
		if (!stack) return
		const total = headers.reduce((sum, header) => sum + (header?.offsetHeight ?? 0), 0)
		stack.style.setProperty('--heads-h', `${total}px`)
	}

	return {
		update,
		measureHeads,
		observedHeaders: () => headers.filter((header): header is HTMLElement => header !== null),
		cardRef: (i: number) => cardRefs[i],
		bodyRef: (i: number) => bodyRefs[i],
		headerRef: (i: number) => headerRefs[i],
		initialProgress: (i: number) => (i === 0 ? 1 : 0),
		isInteractive: (i: number) => interactive[i],
		isOpened: (i: number) => opened[i],
		subscribe: (notify: () => void) => {
			listeners.add(notify)
			return () => {
				listeners.delete(notify)
			}
		},
	}
}

export type StackScrub = ReturnType<typeof createStackStore>

// Listener de scroll passivo + um requestAnimationFrame por frame (vários eventos de scroll no mesmo frame viram uma atualização).
export function useStackScrub(count: number): StackScrub {
	const [store] = useState(() => createStackStore(count))
	const reduced = usePrefersReducedMotion()
	const frame = useRef(0)

	// Fica fora do efeito do scroll: com reduced-motion todos os cards abertos também precisam da reserva exata.
	useEffect(() => {
		store.measureHeads()
		const observer = new ResizeObserver(store.measureHeads)
		store.observedHeaders().forEach((header) => observer.observe(header))
		return () => observer.disconnect()
	}, [store])

	useEffect(() => {
		if (reduced) return
		const schedule = () => {
			if (frame.current) return
			frame.current = requestAnimationFrame(() => {
				frame.current = 0
				store.update()
			})
		}
		store.update()
		window.addEventListener('scroll', schedule, { passive: true })
		window.addEventListener('resize', schedule)
		return () => {
			window.removeEventListener('scroll', schedule)
			window.removeEventListener('resize', schedule)
			cancelAnimationFrame(frame.current)
			frame.current = 0
		}
	}, [reduced, store])

	return store
}
