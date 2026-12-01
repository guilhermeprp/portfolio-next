import { subscribeWandLight, type WandLight } from '@/shared/lib/wand-light'

// Luz da varinha na névoa. A ponta acende a névoa com intensidade 1; a cada TRAIL_EVERY segundos de gesto ela deixa
// uma cópia no rastro, que esmaece com constante TRAIL_FADE (some em cerca de 1,2 s). Pousada, vira a luz de repouso,
// mais fraca, que respira junto com a estrela.
export const MIST_LIGHTS = 8
const TRAIL = MIST_LIGHTS - 1
const TRAIL_EVERY = 0.15
const TRAIL_FADE = 0.36
const HEAD_EASE = 0.15
const REST_POWER = 0.5
// Mesmo ritmo do pip-breathe (hero-title.module.css): começa 0,4 s após o pouso, ciclo de 3,6 s, pico em 56%.
const BREATH_DELAY = 0.4
const BREATH_PERIOD = 3.6
const BREATH_PEAK = 0.56

const smooth = (t: number) => t * t * (3 - 2 * t)

function breath(sinceLanding: number): number {
	const phase = Math.max(0, sinceLanding - BREATH_DELAY) / BREATH_PERIOD
	const f = phase - Math.floor(phase)
	return smooth(f < BREATH_PEAK ? f / BREATH_PEAK : (1 - f) / (1 - BREATH_PEAK))
}

// Raio da luz em pixels CSS: maior em telas grandes, entre 120 e 220 px.
const lightRadius = () => Math.min(220, Math.max(120, Math.min(innerWidth, innerHeight) * 0.2))

export type MistWandLight = {
	// xy em pixels do canvas (origem embaixo), z a intensidade: o formato do uniform uLights.
	lights: Float32Array
	radius: () => number
	step: (dt: number, size: [number, number]) => void
	destroy: () => void
}

// Segue a luz publicada pelo feitiço. `titleBlock` é o bloco do título, cuja opacidade cai na saída do hero:
// a luz da estrela some junto com ele.
export function createMistWandLight(canvas: HTMLCanvasElement, titleBlock: Element | null): MistWandLight {
	const lights = new Float32Array(MIST_LIGHTS * 3)
	let spark: Extract<WandLight, { kind: 'spark' }> | null = null
	let star: HTMLElement | null = null
	let landedAt = 0
	let clock = 0
	let sinceDrop = 0
	let slot = 0
	let power = 0
	const unsubscribe = subscribeWandLight((light) => {
		spark = light.kind === 'spark' ? light : null
		star = light.kind === 'star' ? light.el : null
		if (star) landedAt = clock
	})

	// Posição da luz principal na viewport e a intensidade que ela persegue.
	const target = (): [number, number, number] => {
		if (spark) return [spark.x, spark.y, REST_POWER + (1 - REST_POWER) * spark.power]
		if (!star) return [0, 0, 0]
		const at = star.getBoundingClientRect()
		const fade = titleBlock ? Number(getComputedStyle(titleBlock).opacity) : 1
		return [at.left, at.top, REST_POWER * (0.7 + 0.3 * breath(clock - landedAt)) * fade]
	}

	const fadeTrail = (dt: number): boolean => {
		const decay = Math.exp(-dt / TRAIL_FADE)
		let lit = false
		for (let i = 1; i < MIST_LIGHTS; i++) {
			lights[i * 3 + 2] *= decay
			lit ||= lights[i * 3 + 2] > 0.002
		}
		return lit
	}

	return {
		lights,
		radius: lightRadius,
		step(dt, size) {
			clock += dt
			const trailLit = fadeTrail(dt)
			const [x, y, goal] = target()
			power += (goal - power) * (1 - Math.exp(-dt / HEAD_EASE))
			if (!trailLit && power < 0.002) {
				lights[2] = 0
				return
			}
			const box = canvas.getBoundingClientRect()
			const cx = ((x - box.left) * size[0]) / Math.max(box.width, 1)
			const cy = ((box.bottom - y) * size[1]) / Math.max(box.height, 1)
			lights.set([cx, cy, power], 0)
			sinceDrop += dt
			if (spark && sinceDrop >= TRAIL_EVERY) {
				sinceDrop = 0
				lights.set([cx, cy, power * 0.85], (1 + slot) * 3)
				slot = (slot + 1) % TRAIL
			}
		},
		destroy: unsubscribe,
	}
}
