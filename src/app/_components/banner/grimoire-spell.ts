// Roteiro do feitiço do grimório, disparado por um clique: abre, folheia devagar soltando brasas, acelera, entra em
// frenesi (folhas voando, raios, tremor, clarão) e fecha com um estalo. Aqui só o tempo: cada quadro vira um conjunto
// de intensidades que o worker aplica no modelo, nas folhas e nos efeitos. Cerca de 5 s no total.
import type { LeafRhythm } from './grimoire-leaves'

const OPEN = 0.6
const READ = OPEN + 1.6
const ESCALATE = READ + 1
const FRENZY = ESCALATE + 1.6
// A capa bate em 0,3 s (acelerando) e o tremor some em 0,35 s depois da batida.
const SLAM = 0.3
const SETTLE = 0.35

const SLOW: LeafRhythm = { interval: 0.9, duration: 0.8 }
const FAST: LeafRhythm = { interval: 0.08, duration: 0.3 }

export type SpellState = {
	// Pose do livro (0 fechado, 1 aberto).
	open: number
	// Ritmo das folhas; null: nenhuma folha nova (as do ar terminam depressa).
	leaves: LeafRhythm | null
	// Brasas por segundo.
	embers: number
	// De 0 a 1: raios, tremor e clarão crimson.
	bolts: number
	shake: number
	flash: number
	// Só no quadro da batida da capa: um último pulso de brasas.
	burst: boolean
}

const REST: SpellState = { open: 0, leaves: null, embers: 0, bolts: 0, shake: 0, flash: 0, burst: false }

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2)

export type Spell = {
	start: () => void
	// Avança `dt` segundos; `flying`: ainda há folha no ar (a capa só bate depois que todas pousam).
	step: (dt: number, flying: boolean) => SpellState
	// O feitiço está rodando (do clique até o tremor da batida sumir).
	readonly active: boolean
}

export function createSpell(): Spell {
	let time = -1
	let slamAt = -1
	let burstDone = false

	// Do clique até o fim do frenesi.
	const rising = (t: number): SpellState => {
		if (t < OPEN) return { ...REST, open: easeInOut(t / OPEN), embers: 10 * (t / OPEN) }
		if (t < READ) return { ...REST, open: 1, leaves: SLOW, embers: 35 }
		if (t < ESCALATE) {
			// O ritmo das folhas acelera em progressão geométrica, devagar no começo.
			const k = ((t - READ) / (ESCALATE - READ)) ** 2
			return {
				...REST,
				open: 1,
				leaves: {
					interval: SLOW.interval * (FAST.interval / SLOW.interval) ** k,
					duration: mix(SLOW.duration, FAST.duration, k),
				},
				embers: mix(35, 160, k),
				bolts: 0.4 * clamp01((k - 0.5) / 0.5),
				shake: 0.25 * k,
				flash: 0.25 * k,
			}
		}
		const f = clamp01((t - ESCALATE) / (FRENZY - ESCALATE))
		return {
			...REST,
			open: 1,
			leaves: FAST,
			embers: 320,
			bolts: 1,
			shake: mix(0.35, 1, f),
			// O clarão pulsa, cada vez mais forte.
			flash: mix(0.45, 1, f) * (0.7 + 0.3 * Math.sin(t * 23)),
		}
	}

	// Depois do frenesi: espera as folhas pousarem, bate a capa e deixa o tremor sumir.
	const falling = (t: number, flying: boolean): SpellState => {
		if (slamAt < 0 && !flying) slamAt = t
		if (slamAt < 0) return { ...REST, open: 1, embers: 120, bolts: 0.6, shake: 1, flash: 0.6 }
		const s = (t - slamAt) / SLAM
		if (s < 1) return { ...REST, open: 1 - s ** 3, embers: 30, shake: 0.6, flash: 0.3 * (1 - s) }
		const after = t - slamAt - SLAM
		return { ...REST, shake: 0.9 * Math.exp(-after / 0.12) }
	}

	return {
		start() {
			time = 0
			slamAt = -1
			burstDone = false
		},
		step(dt, flying) {
			if (time < 0) return REST
			time += dt
			if (time < FRENZY) return rising(time)
			const state = falling(time, flying)
			// A batida vale um quadro só, qualquer que seja o dt.
			const slammed = slamAt >= 0 && time - slamAt >= SLAM
			state.burst = slammed && !burstDone
			if (slammed) burstDone = true
			if (slammed && time - slamAt - SLAM >= SETTLE) time = -1
			return state
		},
		get active() {
			return time >= 0
		},
	}
}
