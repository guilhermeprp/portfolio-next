'use client';

import React, { useEffect, useRef } from 'react'
import { useMotionValue, useReducedMotion, useSpring } from 'motion/react'

// Mola suavizada a pedido do Guilherme: passa ~8% do alvo (o elastic.out(1, 0.3) do gsap passava ~37%).
const SPRING = { stiffness: 300, damping: 22, mass: 1 }
const STRENGTH = 0.25

export default function Magnetic({ children }: { children: React.ReactElement<{ ref?: React.Ref<HTMLDivElement> }> }) {
	const magnetic = useRef<HTMLDivElement>(null);
	const reduced = useReducedMotion();

	const targetX = useMotionValue(0);
	const targetY = useMotionValue(0);
	const x = useSpring(targetX, SPRING);
	const y = useSpring(targetY, SPRING);

	useEffect(() => {
		const el = magnetic.current;
		if (!el) return;
		// Com prefers-reduced-motion o item fica parado: nada segue o ponteiro.
		if (reduced) {
			el.style.transform = '';
			return;
		}

		const apply = () => {
			el.style.transform = `translate3d(${x.get()}px, ${y.get()}px, 0)`;
		};
		const unsubX = x.on('change', apply);
		const unsubY = y.on('change', apply);

		const move = (nx: number, ny: number) => {
			targetX.set(nx);
			targetY.set(ny);
		};

		const onMove = (e: MouseEvent) => {
			const { height, width, left, top } = el.getBoundingClientRect();
			move((e.clientX - (left + width / 2)) * STRENGTH, (e.clientY - (top + height / 2)) * STRENGTH);
		};
		const onLeave = () => move(0, 0);

		el.addEventListener('mousemove', onMove);
		el.addEventListener('mouseleave', onLeave);

		return () => {
			el.removeEventListener('mousemove', onMove);
			el.removeEventListener('mouseleave', onLeave);
			unsubX();
			unsubY();
		};
	}, [x, y, targetX, targetY, reduced])

	return (
		React.cloneElement(children, { ref: magnetic })
	)
}
