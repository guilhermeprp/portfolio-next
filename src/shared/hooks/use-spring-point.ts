import { useCallback, useEffect, useState } from 'react'
import { createSpring, createSpringDriver, type SpringConfig } from '@/shared/lib/spring'

function createSpringPoint(config: SpringConfig) {
	const x = createSpring(config)
	const y = createSpring(config)
	let element: HTMLElement | null = null

	const write = () => {
		if (!element) return
		// Em repouso (0, 0) limpa o transform: translate3d promoveria uma camada de composição sem deslocamento algum.
		element.style.transform =
			x.value === 0 && y.value === 0 ? '' : `translate3d(${x.value}px, ${y.value}px, 0)`
	}
	const driver = createSpringDriver([x, y], write)

	return {
		// Ref de callback: o elemento pode montar depois do hook (como o modal, que só existe com mouse) e já nasce na posição certa.
		attach: (el: HTMLElement | null) => {
			element = el
			if (el) write()
		},
		moveTo: (nx: number, ny: number) => {
			x.set(nx)
			y.set(ny)
			driver.start()
		},
		jumpTo: (nx: number, ny: number) => {
			x.jump(nx)
			y.jump(ny)
			write()
		},
		stop: driver.stop,
	}
}

// Posiciona um elemento com translate3d seguindo uma mola: o valor vai direto para o estilo, sem re-render por frame.
export function useSpringPoint(config: SpringConfig) {
	const [point] = useState(() => createSpringPoint(config))
	useEffect(() => point.stop, [point])
	return {
		attach: useCallback((el: HTMLElement | null) => point.attach(el), [point]),
		moveTo: point.moveTo,
		jumpTo: point.jumpTo,
	}
}
