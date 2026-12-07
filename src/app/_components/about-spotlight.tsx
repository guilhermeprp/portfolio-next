'use client'

import { useEffect, useRef } from 'react'
import { useFinePointer } from '@/shared/hooks/use-fine-pointer'
import { usePrefersReducedMotion } from '@/shared/hooks/use-prefers-reduced-motion'
import { useSpringPoint } from '@/shared/hooks/use-spring-point'
import styles from './about-spotlight.module.css'

const SIZE = 480
const SPRING = { stiffness: 120, damping: 20, mass: 1 }

// Brilho que segue o mouse sobre a grade de pilares. Escuta o elemento pai (a grade),
// move o brilho por translate3d direto no estilo (sem setState) e só existe com mouse e sem reduced-motion.
// A camada passa meio brilho além da grade (--spill no CSS), então ele transborda dos cards sem ser cortado.
export function AboutSpotlight(): React.JSX.Element | null {
	const finePointer = useFinePointer()
	const reducedMotion = usePrefersReducedMotion()
	const enabled = finePointer && !reducedMotion
	const layerRef = useRef<HTMLDivElement>(null)
	const { attach, moveTo, jumpTo } = useSpringPoint(SPRING)

	useEffect(() => {
		const layer = layerRef.current
		const area = layer?.parentElement
		if (!enabled || !layer || !area) return

		// Última posição do ponteiro na tela: na rolagem com o mouse parado não há pointermove, mas a grade anda.
		let clientX = 0
		let clientY = 0
		let lit = false
		const follow = () => {
			const box = layer.getBoundingClientRect()
			return [clientX - box.left - SIZE / 2, clientY - box.top - SIZE / 2] as const
		}
		const light = (event: PointerEvent) => {
			clientX = event.clientX
			clientY = event.clientY
			// Nasce sob o ponteiro, sem atravessar a grade vindo do canto.
			jumpTo(...follow())
			layer.style.opacity = '1'
			lit = true
		}
		// Também acende no primeiro movimento: com o mouse já sobre a grade (recarga, rolagem), pointerenter não vem.
		const onMove = (event: PointerEvent) => {
			if (!lit) return light(event)
			clientX = event.clientX
			clientY = event.clientY
			moveTo(...follow())
		}
		const onScroll = () => {
			if (lit) moveTo(...follow())
		}
		const onLeave = () => {
			layer.style.opacity = '0'
			lit = false
		}

		const options = { passive: true } as const
		area.addEventListener('pointerenter', light, options)
		area.addEventListener('pointermove', onMove, options)
		area.addEventListener('pointerleave', onLeave, options)
		window.addEventListener('scroll', onScroll, options)
		return () => {
			area.removeEventListener('pointerenter', light)
			area.removeEventListener('pointermove', onMove)
			area.removeEventListener('pointerleave', onLeave)
			window.removeEventListener('scroll', onScroll)
		}
	}, [enabled, moveTo, jumpTo])

	if (!enabled) return null
	return (
		<div
			ref={layerRef}
			className={styles.layer}
			style={{ '--spill': `${SIZE / 2}px` } as React.CSSProperties}
			aria-hidden="true"
		>
			<div ref={attach} className={styles.glow} style={{ width: SIZE, height: SIZE }} />
		</div>
	)
}
