'use client'

import React, { useCallback, useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'
import { useSpringPoint } from '@/shared/hooks/use-spring-point'

// Mola suavizada a pedido do Guilherme: passa ~8% do alvo (o elastic.out(1, 0.3) do gsap passava ~37%).
const SPRING = { stiffness: 300, damping: 22, mass: 1 }
const STRENGTH = 0.25

export default function Magnetic({
	children,
}: {
	children: React.ReactElement<{ ref?: React.Ref<HTMLDivElement> }>
}) {
	const magnetic = useRef<HTMLDivElement>(null)
	const reduced = usePrefersReducedMotion()
	const { attach: attachSpring, moveTo } = useSpringPoint(SPRING)

	const setRef = useCallback(
		(el: HTMLDivElement | null) => {
			magnetic.current = el
			attachSpring(el)
		},
		[attachSpring],
	)

	useEffect(() => {
		const el = magnetic.current
		// Com prefers-reduced-motion o item fica parado: nada segue o ponteiro.
		if (!el || reduced) return

		const onMove = (e: MouseEvent) => {
			const { height, width, left, top } = el.getBoundingClientRect()
			moveTo((e.clientX - (left + width / 2)) * STRENGTH, (e.clientY - (top + height / 2)) * STRENGTH)
		}
		const onLeave = () => moveTo(0, 0)

		el.addEventListener('mousemove', onMove)
		el.addEventListener('mouseleave', onLeave)

		return () => {
			el.removeEventListener('mousemove', onMove)
			el.removeEventListener('mouseleave', onLeave)
		}
	}, [moveTo, reduced])

	return React.cloneElement(children, { ref: setRef })
}
