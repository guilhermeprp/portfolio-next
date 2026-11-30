import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'

// O card 01 já vem aberto; o 02 começa a abrir assim que o cabeçalho dele aparece inteiro no pé da viewport.
const NEXT_OPEN_AT = 1
// O botão só entra na ordem de tabulação e recebe toque quando o card está praticamente aberto.
const INTERACTIVE_FROM = 0.95

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

// Card i sobe o quanto os cards acima dele escondem (ver .card no CSS): os fechados inteiros, contados, e o que está abrindo,
// pela fração que falta. O CSS aplica o respiro mínimo do corpo; as etapas não se sobrepõem, então só um card fica no meio.
const liftOf = (progress: number[], i: number) => {
	const above = progress.slice(0, i)
	return {
		'--closed-above': above.filter((p) => p === 0).length,
		'--opening-above': above.reduce((sum, p) => (p > 0 && p < 1 ? sum + (1 - p) : sum), 0),
	}
}
type Lift = ReturnType<typeof liftOf>

// Estado do scrub fora do React: o progresso (0 a 1) de cada card vai direto para o DOM (--p e a subida), então o
// React não re-renderiza durante o scroll. Só os limiares abaixo viram estado, e só quando são cruzados.
function createStackStore(count: number) {
	const initialProgress: number[] = Array.from({ length: count }, (_, i) => (i === 0 ? 1 : 0))
	const initialLift = initialProgress.map((_, i) => liftOf(initialProgress, i))
	const progress = [...initialProgress]
	const lift = initialLift.map((value) => ({ ...value }))
	const interactive = progress.map((p) => p >= INTERACTIVE_FROM)
	const opened = progress.map((p) => p > 0)
	const cards: (HTMLElement | null)[] = Array(count).fill(null)
	const headers: (HTMLElement | null)[] = Array(count).fill(null)
	const listeners = new Set<() => void>()

	const refSetter = (list: (HTMLElement | null)[], i: number) => (el: HTMLElement | null) => {
		list[i] = el
	}
	const cardRefs = progress.map((_, i) => refSetter(cards, i))
	const headerRefs = progress.map((_, i) => refSetter(headers, i))

	const setProgress = (i: number, p: number) => {
		if (progress[i] === p) return false
		progress[i] = p
		cards[i]?.style.setProperty('--p', String(p))
		const nowInteractive = p >= INTERACTIVE_FROM
		const nowOpened = opened[i] || p > 0
		const crossed = nowInteractive !== interactive[i] || nowOpened !== opened[i]
		interactive[i] = nowInteractive
		opened[i] = nowOpened
		return crossed
	}

	const setLift = (i: number, value: Lift) => {
		const current = lift[i] as Lift
		for (const key of Object.keys(value) as (keyof Lift)[]) {
			if (current[key] === value[key]) continue
			current[key] = value[key]
			cards[i]?.style.setProperty(key, String(value[key]))
		}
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
		for (let i = 2; i < count; i++) setLift(i, liftOf(progress, i))
		if (crossed) listeners.forEach((notify) => notify())
	}

	return {
		update,
		cardRef: (i: number) => cardRefs[i],
		headerRef: (i: number) => headerRefs[i],
		initialProgress: (i: number) => initialProgress[i] as number,
		initialLift: (i: number) => initialLift[i] as Lift,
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
