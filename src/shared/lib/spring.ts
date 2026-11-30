export type SpringConfig = { stiffness: number; damping: number; mass: number }

// Critério de repouso do useSpring do motion: abaixo disso a mola para e crava o valor no alvo.
const REST_SPEED = 0.01
const REST_DELTA = 0.001
// Um frame longo (aba em segundo plano, por exemplo) não pode empurrar a mola para além do que o usuário veria.
const MAX_FRAME_MS = 40
const CRITICAL_EPSILON = 1e-4

export type Spring = {
	readonly value: number
	// O novo alvo vale a partir do próximo step(), depois de avançar o frame atual rumo ao alvo antigo.
	set: (target: number) => void
	jump: (value: number) => void
	// Avança dtMs e devolve true enquanto ainda está em movimento.
	step: (dtMs: number) => boolean
}

// Mola amortecida (força = -k·x - c·v), resolvida pela solução analítica a partir da posição e da velocidade do frame em que o alvo mudou,
// como faz o spring do motion: o resultado não depende do tamanho do passo, só do tempo decorrido.
export function createSpring({ stiffness, damping, mass }: SpringConfig, initial = 0): Spring {
	const omega = Math.sqrt(stiffness / mass)
	const ratio = damping / (2 * Math.sqrt(stiffness * mass))
	let value = initial
	let velocity = 0
	let target = initial
	let pending: number | null = null
	// Velocidade medida no último frame (deslocamento / dt), que é a que o motion passa para a nova trajetória (getVelocity).
	// A analítica deixava a mola uns 4% mais colada no mouse do que a versão com motion.
	let frameVelocity = 0
	// Estado de partida da trajetória atual (deslocamento em relação ao alvo e velocidade) e tempo decorrido nela.
	let x0 = 0
	let v0 = 0
	let elapsed = 0

	const at = (t: number): [number, number] => {
		if (ratio < 1 - CRITICAL_EPSILON) {
			const decay = ratio * omega
			const damped = omega * Math.sqrt(1 - ratio * ratio)
			const b = (v0 + decay * x0) / damped
			const e = Math.exp(-decay * t)
			const cos = Math.cos(damped * t)
			const sin = Math.sin(damped * t)
			return [
				e * (x0 * cos + b * sin),
				e * ((damped * b - decay * x0) * cos - (decay * b + damped * x0) * sin),
			]
		}
		if (ratio <= 1 + CRITICAL_EPSILON) {
			const e = Math.exp(-omega * t)
			const c = v0 + omega * x0
			return [e * (x0 + c * t), e * (v0 - omega * c * t)]
		}
		const root = omega * Math.sqrt(ratio * ratio - 1)
		const r1 = -omega * ratio + root
		const r2 = -omega * ratio - root
		const c2 = (v0 - r1 * x0) / (r2 - r1)
		const c1 = x0 - c2
		const e1 = Math.exp(r1 * t)
		const e2 = Math.exp(r2 * t)
		return [c1 * e1 + c2 * e2, c1 * r1 * e1 + c2 * r2 * e2]
	}

	const restart = () => {
		x0 = value - target
		v0 = frameVelocity
		elapsed = 0
	}

	const advance = (dt: number) => {
		const before = value
		elapsed += dt
		const [x, v] = at(elapsed)
		if (Math.abs(v) <= REST_SPEED && Math.abs(x) <= REST_DELTA) {
			value = target
			velocity = 0
			frameVelocity = 0
			return
		}
		value = target + x
		velocity = v
		frameVelocity = dt > 0 ? (value - before) / dt : 0
	}

	return {
		get value() {
			return value
		},
		set(next) {
			pending = next
		},
		jump(next) {
			value = next
			target = next
			pending = null
			velocity = 0
			frameVelocity = 0
			restart()
		},
		// Como o useSpring do motion (frame.update(startAnimation)): o frame do evento ainda avança na trajetória antiga
		// e a nova parte do estado desse frame, com a velocidade preservada.
		step(dtMs) {
			if (value !== target || velocity !== 0) advance(Math.min(dtMs, MAX_FRAME_MS) / 1000)
			if (pending !== null) {
				if (pending !== target) {
					target = pending
					restart()
				}
				pending = null
			}
			return value !== target || velocity !== 0
		},
	}
}

// Um laço requestAnimationFrame para várias molas: roda só enquanto alguma se move e chama onFrame depois de cada passo.
// O relógio é só o do rAF e não volta a zero quando o alvo muda: o evento chega depois do início do frame, e reiniciar
// o relógio nele dava dt = 0 e congelava a mola enquanto o mouse se movia.
export function createSpringDriver(springs: Spring[], onFrame: () => void) {
	let frame = 0
	let last: number | null = null

	const tick = (now: number) => {
		const dt = last === null ? 0 : Math.max(0, now - last)
		last = now
		let moving = false
		for (const spring of springs) if (spring.step(dt)) moving = true
		onFrame()
		frame = moving ? requestAnimationFrame(tick) : 0
		if (!frame) last = null
	}

	return {
		start() {
			if (!frame) frame = requestAnimationFrame(tick)
		},
		stop() {
			cancelAnimationFrame(frame)
			frame = 0
			last = null
		},
	}
}
