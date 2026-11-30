'use client'

import { m, useScroll, useTransform } from 'motion/react'

// Rolagem em que o fundo do menu termina de aparecer: no topo, o menu fica transparente sobre o hero.
const FULL_AT = 80

export default function NavBackdrop(): React.JSX.Element {
	const { scrollY } = useScroll()
	const opacity = useTransform(scrollY, [0, FULL_AT], [0, 1])
	return (
		<m.div
			aria-hidden="true"
			style={{ opacity }}
			className="pointer-events-none absolute inset-0 -z-10 bg-[var(--black)]"
		/>
	)
}
