import { useCallback, useEffect, useMemo, useRef } from 'react'
import { motionValue, useMotionValueEvent, useScroll, type MotionValue } from 'motion/react'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'

// O card 01 já vem aberto; o 02 começa a abrir assim que o cabeçalho dele aparece inteiro no pé da viewport.
const NEXT_OPEN_AT = 1

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

// Progresso de abertura (0 a 1) de cada card, atualizado direto nos MotionValues: o React não re-renderiza durante o scroll.
//
// Um card de cada vez: cada etapa dura, em pixels de scroll, a altura de um card aberto (mais o gap). Assim o cabeçalho
// do card que abre fica praticamente parado na tela enquanto o corpo cresce abaixo dele, a abertura acompanha o dedo 1:1
// e as etapas não se sobrepõem. O progresso só depende do cabeçalho do card 02, cuja posição é fixa (o card 01 está sempre aberto).
export function useStackScrub(count: number) {
	const progress = useMemo<MotionValue<number>[]>(
		() => Array.from({ length: count }, (_, i) => motionValue(i === 0 ? 1 : 0)),
		[count],
	)
	const headers = useRef<(HTMLElement | null)[]>([])
	const reduced = usePrefersReducedMotion()
	const { scrollY } = useScroll()

	const update = useCallback(() => {
		const header = headers.current[1]
		const stack = header?.parentElement?.parentElement
		if (!header || !stack) return
		const { bottom } = header.getBoundingClientRect()
		const step = stack.getBoundingClientRect().height / count
		const scrolled = window.innerHeight * NEXT_OPEN_AT - bottom
		progress.forEach((mv, i) => {
			if (i > 0) mv.set(clamp01(scrolled / step - (i - 1)))
		})
	}, [progress, count])

	useMotionValueEvent(scrollY, 'change', () => {
		if (!reduced) update()
	})

	useEffect(() => {
		if (reduced) return
		update()
		window.addEventListener('resize', update)
		return () => window.removeEventListener('resize', update)
	}, [reduced, update])

	const headerRef = (i: number) => (el: HTMLElement | null) => {
		headers.current[i] = el
	}

	return { progress, headerRef }
}
