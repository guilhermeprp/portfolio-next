// Grimório adormecido na névoa: em repouso ele fica mais escuro, com os metais e o papel apagados, tingido pelo
// vermelho-escuro da névoa e com um brilho crimson fraco de baixo; com o mouse em cima ou durante o feitiço, desperta
// e volta à luz cheia. Tudo são valores de uniform (exposição, neblina, luzes), que existem desde o início: mudar o
// quanto ele dorme não recompila shader nem acrescenta chamada de desenho.
import { DirectionalLight, Fog, type Scene, type WebGLRenderer } from 'three'

// Neblina da cor da névoa perto do livro. A câmera fica a ~5,6 do livro: é nessa distância que a mistura vale.
const MIST = '#2a0410'
const BOOK_DISTANCE = 5.6

const ASLEEP = { exposure: 0.62, environment: 0.25, mist: 0.36, under: 0.9 }
const AWAKE = { exposure: 0.95, environment: 0.5, mist: 0, under: 0 }

// Desperta em 0,4 s e volta a dormir em 0,8 s.
const WAKE_SECONDS = 0.4
const SLEEP_SECONDS = 0.8

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)

export type GrimoireSleep = {
	// Avança rumo a acordado (`awake`) ou adormecido e devolve se ainda está mudando. `jump`: sem transição.
	step: (dt: number, awake: boolean, jump?: boolean) => boolean
}

export function createGrimoireSleep(scene: Scene, renderer: WebGLRenderer): GrimoireSleep {
	const fog = new Fog(MIST, 0, 1)
	scene.fog = fog
	// Brilho crimson de baixo, refletido da névoa.
	const under = new DirectionalLight('#ff003c', 0)
	under.position.set(0, -4, 1.5)
	scene.add(under)

	let wake = 0
	const apply = () => {
		const t = smooth(wake)
		renderer.toneMappingExposure = mix(ASLEEP.exposure, AWAKE.exposure, t)
		scene.environmentIntensity = mix(ASLEEP.environment, AWAKE.environment, t)
		under.intensity = mix(ASLEEP.under, AWAKE.under, t)
		// Neblina linear a partir da câmera: a fração `mist` na distância do livro.
		fog.far = BOOK_DISTANCE / Math.max(mix(ASLEEP.mist, AWAKE.mist, t), 1e-4)
	}
	apply()

	return {
		step(dt, awake, jump = false) {
			const target = awake ? 1 : 0
			if (wake === target) return false
			wake = jump
				? target
				: awake
					? Math.min(wake + dt / WAKE_SECONDS, 1)
					: Math.max(wake - dt / SLEEP_SECONDS, 0)
			apply()
			return wake !== target
		},
	}
}
