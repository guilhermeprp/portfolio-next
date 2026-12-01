import { createSpring } from '@/shared/lib/spring'

const CURSOR_SPRING = { stiffness: 22, damping: 13, mass: 1 }
const RIPPLE_SECONDS = 3
const TOUCH_OPEN_SECONDS = 2.2

const easeOut = (t: number) => 1 - (1 - Math.min(t, 1)) ** 3

export type MistPointer = {
	step: (dt: number) => void
	// Em pixels CSS do canvas (y de cima para baixo) e a força da abertura, de 0 a 1.
	readonly cursor: [number, number, number]
	// Centro em pixels CSS do canvas, idade em segundos e força.
	readonly ripple: { x: number; y: number; age: number; power: number }
	destroy: () => void
}

// O mouse abre a fumaça em volta dele; o toque abre por alguns segundos onde tocou; o clique solta uma onda.
export function createMistPointer(canvas: HTMLCanvasElement, section: HTMLElement | null): MistPointer {
	const x = createSpring(CURSOR_SPRING, 0.5)
	const y = createSpring(CURSOR_SPRING, 0.5)
	const strength = createSpring(CURSOR_SPRING)
	let touchOpen = 0
	let ripple = { x: 0, y: 0, age: RIPPLE_SECONDS, power: 0 }

	const local = (event: PointerEvent): [number, number] => {
		const box = canvas.getBoundingClientRect()
		return [event.clientX - box.left, event.clientY - box.top]
	}
	const onMove = (event: PointerEvent) => {
		const [px, py] = local(event)
		const inside = py >= 0 && py <= canvas.clientHeight
		// Entrando de fora, a abertura nasce no cursor em vez de deslizar desde o último ponto.
		if (inside && strength.value < 0.05) {
			x.jump(px)
			y.jump(py)
		}
		x.set(px)
		y.set(py)
		strength.set(inside ? 1 : 0)
	}
	const onDown = (event: PointerEvent) => {
		if ((event.target as Element).closest('a, button')) return
		const [px, py] = local(event)
		ripple = { x: px, y: py, age: 0, power: 1 }
		if (event.pointerType !== 'mouse') {
			x.jump(px)
			y.jump(py)
			touchOpen = 1
		}
	}

	const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
	if (fine) window.addEventListener('pointermove', onMove, { passive: true })
	section?.addEventListener('pointerdown', onDown, { passive: true })

	return {
		step(dt) {
			x.step(dt * 1000)
			y.step(dt * 1000)
			strength.step(dt * 1000)
			ripple.age += dt
			touchOpen = Math.max(0, touchOpen - dt / TOUCH_OPEN_SECONDS)
		},
		get cursor(): [number, number, number] {
			return [x.value, y.value, Math.max(strength.value, easeOut(touchOpen))]
		},
		get ripple() {
			return ripple
		},
		destroy() {
			window.removeEventListener('pointermove', onMove)
			section?.removeEventListener('pointerdown', onDown)
		},
	}
}
