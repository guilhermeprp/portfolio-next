'use client'

import { useEffect, useRef } from 'react'
import { publishMist } from '@/shared/lib/mist-ready'
import styles from './hero-mist.module.css'

type NetworkInformation = { saveData?: boolean; effectiveType?: string }

// A névoa é enfeite: só roda sem reduced-motion, sem economia de dados e fora de rede 2g/3g.
function mayAnimate(): boolean {
	if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return false
	const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection
	if (connection?.saveData) return false
	return !(connection?.effectiveType && ['slow-2g', '2g', '3g'].includes(connection.effectiveType))
}

// Fundo do hero. O HTML do servidor traz o fundo estático (CSS, com a distribuição de cor do primeiro quadro da névoa).
// A névoa não baixa mídia, então não espera o `load` nem o pre-loader: o motor é pedido na hidratação, no mesmo
// momento em que o feitiço se arma. Com pre-loader, ela já desenha por baixo quando a tela abre; sem ele, o primeiro
// quadro sai junto com o início do gesto da faísca.
export default function HeroMist(): React.JSX.Element {
	const rootRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		const root = rootRef.current
		if (!root) return
		// Sem névoa, a faísca não espera nada.
		if (!mayAnimate()) {
			publishMist('none')
			return
		}
		let cancelled = false
		let unmount: (() => void) | undefined
		import('./mist-engine')
			.then(({ mountMist }) => {
				if (!cancelled) unmount = mountMist(root, styles.canvas)
			})
			// Se o chunk não chegar, fica o fundo estático.
			.catch(() => publishMist('none'))
		return () => {
			cancelled = true
			unmount?.()
		}
	}, [])

	return <div ref={rootRef} aria-hidden="true" data-hero-mist="" className={styles.stage} />
}
