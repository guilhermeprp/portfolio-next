// Efeitos do feitiço sobre as páginas abertas: brasas que sobem (como as da névoa), raios em zigue-zague e um clarão
// crimson. Cada efeito é uma malha só (uma chamada de desenho), com buffers alocados uma vez; a cada quadro só mudam
// posições e cores (RGBA por vértice: alfa zero apaga).
import {
	BufferAttribute,
	CustomBlending,
	BufferGeometry,
	DataTexture,
	DoubleSide,
	DynamicDrawUsage,
	Group,
	Mesh,
	MeshBasicMaterial,
	OneFactor,
	PointLight,
	Points,
	PointsMaterial,
	Vector3,
} from 'three'
import type { LeafFrame } from './grimoire-leaves'
import { PAGE } from './grimoire-pages'
import type { SpellState } from './grimoire-spell'

// Cores em linear (o three trata cor de vértice como linear): crimson #ff003c, ember #ff6b4a e o núcleo dos raios,
// um rosa claro (off-white tingido de crimson, sem branco estourado).
const CRIMSON = [1, 0, 0.045]
const EMBER = [1, 0.147, 0.069]
const CORE = [0.95, 0.42, 0.48]

const EMBERS = 256
const EMBER_SIZE = 0.2
// Brasas soltas de uma vez na batida da capa.
const BURST = 70

const BOLTS = 5
const JOINTS = 9
// Seção do raio: borda apagada, crimson, núcleo, crimson, borda apagada.
const ACROSS = [-1, -0.35, 0, 0.35, 1]
const SHADE = [0, 1, 2, 1, 0]
const BOLT_WIDTH = 0.06

const FLASH = 3.5

const random = (a: number, b: number) => a + Math.random() * (b - a)

// Ponto redondo e macio para as brasas, sem canvas: 16 × 16 com queda radial no alfa.
function dotTexture(): DataTexture {
	const size = 16
	const data = new Uint8Array(size * size * 4)
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
			const a = Math.max(0, 1 - d) ** 1.5
			data.set([255, 255, 255, Math.round(a * 255)], (y * size + x) * 4)
		}
	const texture = new DataTexture(data, size, size)
	texture.needsUpdate = true
	return texture
}

// Um ponto aleatório sobre as duas páginas abertas, um pouco acima delas.
function onSpread(frame: LeafFrame, out: Float32Array, at: number, lift: number): void {
	const side = Math.random() < 0.5 ? -1 : 1
	out[at] = frame.hingeX + side * (PAGE.gap + random(0.05, PAGE.width - 0.05))
	out[at + 1] = random(-0.45, 0.45) * PAGE.height
	out[at + 2] = frame.base + lift
}

function createEmbers(frame: LeafFrame) {
	const position = new BufferAttribute(new Float32Array(EMBERS * 3), 3).setUsage(DynamicDrawUsage)
	const color = new BufferAttribute(new Float32Array(EMBERS * 4), 4).setUsage(DynamicDrawUsage)
	const velocity = new Float32Array(EMBERS * 3)
	const age = new Float32Array(EMBERS)
	const span = new Float32Array(EMBERS)
	const seed = new Float32Array(EMBERS)
	const geometry = new BufferGeometry()
	geometry.setAttribute('position', position)
	geometry.setAttribute('color', color)
	// Mistura normal: a brasa aparece como ponto vermelho no papel claro e como brilho no fundo escuro.
	const points = new Points(
		geometry,
		new PointsMaterial({
			size: EMBER_SIZE,
			map: dotTexture(),
			vertexColors: true,
			transparent: true,
			depthWrite: false,
		}),
	)
	points.frustumCulled = false

	let cursor = 0
	let owed = 0
	let alive = 0
	const spawn = () => {
		const i = cursor
		cursor = (cursor + 1) % EMBERS
		onSpread(frame, position.array as Float32Array, i * 3, 0.02)
		velocity.set([random(-0.08, 0.08), random(-0.08, 0.08), random(0.3, 0.7)], i * 3)
		age[i] = 0
		span[i] = random(1.1, 2)
		seed[i] = Math.random()
	}

	return {
		points,
		// Avança e devolve se ainda há brasa acesa.
		step(dt: number, rate: number, burst: boolean, time: number): boolean {
			owed += rate * dt
			for (; owed >= 1; owed--) spawn()
			if (burst) for (let n = 0; n < BURST; n++) spawn()
			if (!alive && !rate && !burst) return false
			const p = position.array as Float32Array
			const c = color.array as Float32Array
			alive = 0
			for (let i = 0; i < EMBERS; i++) {
				if (age[i] >= span[i]) {
					c[i * 4 + 3] = 0
					continue
				}
				age[i] += dt
				alive++
				const s = seed[i]
				p[i * 3] += (velocity[i * 3] + 0.05 * Math.sin(time * 2 + s * 6)) * dt
				p[i * 3 + 1] += velocity[i * 3 + 1] * dt
				p[i * 3 + 2] += velocity[i * 3 + 2] * dt
				const life = age[i] / span[i]
				const fade = Math.min(age[i] / 0.15, 1) * (1 - life * life)
				const flicker = 0.65 + 0.35 * Math.sin(time * (14 + s * 10) + s * 40)
				for (let ch = 0; ch < 3; ch++) c[i * 4 + ch] = 1.6 * (CRIMSON[ch] + (EMBER[ch] - CRIMSON[ch]) * s)
				c[i * 4 + 3] = fade * flicker
			}
			position.needsUpdate = color.needsUpdate = true
			return alive > 0
		},
	}
}

function createBolts(frame: LeafFrame) {
	const perBolt = JOINTS * ACROSS.length
	const position = new BufferAttribute(new Float32Array(BOLTS * perBolt * 3), 3).setUsage(DynamicDrawUsage)
	const color = new BufferAttribute(new Float32Array(BOLTS * perBolt * 4), 4).setUsage(DynamicDrawUsage)
	const index: number[] = []
	for (let b = 0; b < BOLTS; b++)
		for (let j = 0; j < JOINTS - 1; j++)
			for (let k = 0; k < ACROSS.length - 1; k++) {
				const v = b * perBolt + j * ACROSS.length + k
				const w = v + ACROSS.length
				index.push(v, w, v + 1, v + 1, w, w + 1)
			}
	const geometry = new BufferGeometry()
	geometry.setAttribute('position', position)
	geometry.setAttribute('color', color)
	geometry.setIndex(index)
	// Luz somada (aditiva) na cor; no alfa, o canal mais forte. Assim o raio brilha sobre o papel e, onde o canvas é
	// transparente, vira um brilho crimson por cima da névoa (e não um traço preto opaco).
	const mesh = new Mesh(
		geometry,
		new MeshBasicMaterial({
			vertexColors: true,
			transparent: true,
			depthWrite: false,
			side: DoubleSide,
			blending: CustomBlending,
			blendSrc: OneFactor,
			blendDst: OneFactor,
			blendSrcAlpha: OneFactor,
			blendDstAlpha: OneFactor,
		}),
	)
	mesh.frustumCulled = false

	// Trajeto de cada raio (juntas em coordenadas do livro), idade, duração e espera até o próximo.
	const paths = new Float32Array(BOLTS * JOINTS * 3)
	const bolts = Array.from({ length: BOLTS }, () => ({ age: 1, span: 0, wait: random(0, 0.2) }))
	const origin = new Float32Array(3)
	const strike = (b: number) => {
		onSpread(frame, origin, 0, 0.03)
		const dir = new Vector3(random(-0.7, 0.7), random(-0.7, 0.7), 1).normalize()
		const length = random(0.5, 1)
		for (let j = 0; j < JOINTS; j++) {
			const t = j / (JOINTS - 1)
			const jitter = j === 0 ? 0 : 0.09
			paths.set(
				[
					origin[0] + dir.x * length * t + random(-jitter, jitter),
					origin[1] + dir.y * length * t + random(-jitter, jitter),
					origin[2] + dir.z * length * t + random(-jitter, jitter) * 0.5,
				],
				(b * JOINTS + j) * 3,
			)
		}
		bolts[b].age = 0
		bolts[b].span = random(0.12, 0.2)
	}

	const joint = new Vector3()
	const next = new Vector3()
	const along = new Vector3()
	const toCamera = new Vector3()
	const side = new Vector3()
	// Escreve a fita do raio `b` virada para a câmera, com brilho `glow` (0 apaga).
	const draw = (b: number, glow: number, camera: Vector3) => {
		const p = position.array as Float32Array
		const c = color.array as Float32Array
		for (let j = 0; j < JOINTS; j++) {
			const at = (b * JOINTS + j) * 3
			joint.fromArray(paths, at)
			next.fromArray(paths, (b * JOINTS + Math.min(j + 1, JOINTS - 1)) * 3)
			if (j === JOINTS - 1) next.fromArray(paths, at - 3)
			along.subVectors(next, joint)
			if (j === JOINTS - 1) along.negate()
			toCamera.subVectors(camera, joint)
			side.crossVectors(along, toCamera).normalize()
			// Afina até a ponta.
			const width = BOLT_WIDTH * (1 - (0.6 * j) / (JOINTS - 1))
			for (let k = 0; k < ACROSS.length; k++) {
				const v = (b * JOINTS + j) * ACROSS.length + k
				p.set(
					[
						joint.x + side.x * ACROSS[k] * width,
						joint.y + side.y * ACROSS[k] * width,
						joint.z + side.z * ACROSS[k] * width,
					],
					v * 3,
				)
				const tone = SHADE[k] === 2 ? CORE : CRIMSON
				const k2 = SHADE[k] ? glow : 0
				c.set([tone[0] * k2, tone[1] * k2, tone[2] * k2, k2 * Math.max(...tone)], v * 4)
			}
		}
	}

	let lit = false
	return {
		mesh,
		// `power` (0 a 1): frequência e brilho dos raios. Devolve se ainda há raio aceso.
		step(dt: number, power: number, camera: Vector3): boolean {
			if (!power && !lit) return false
			lit = false
			bolts.forEach((bolt, b) => {
				if (bolt.age >= bolt.span) {
					bolt.wait -= dt
					if (power > 0 && bolt.wait <= 0) strike(b)
					else return draw(b, 0, camera)
				}
				bolt.age += dt
				// Acende em 20 ms e apaga rápido, com tremulação; depois espera menos quanto mais forte o feitiço.
				const attack = Math.min(bolt.age / 0.02, 1)
				const glow = attack * Math.exp(-bolt.age / 0.07) * random(0.75, 1) * Math.max(power, 0.3)
				if (bolt.age >= bolt.span) bolt.wait = random(0.03, 0.25) / Math.max(power, 0.2)
				draw(b, glow, camera)
				lit = true
			})
			position.needsUpdate = color.needsUpdate = true
			return lit
		},
	}
}

export type SpellEffects = {
	object: Group
	// `camera`: posição da câmera em coordenadas do livro (os raios viram para ela). Devolve se algo ainda brilha.
	step: (dt: number, state: SpellState, camera: Vector3) => boolean
}

export function createSpellEffects(frame: LeafFrame): SpellEffects {
	const embers = createEmbers(frame)
	const bolts = createBolts(frame)
	// O clarão é uma luz que existe desde o início, apagada: acender não muda o número de luzes, então não recompila
	// os shaders no meio do feitiço.
	const flash = new PointLight('#ff003c', 0, 3, 2)
	flash.position.set(frame.hingeX, 0, frame.base + 0.9)
	const object = new Group()
	object.add(embers.points, bolts.mesh, flash)
	let time = 0
	return {
		object,
		step(dt, state, camera) {
			time += dt
			flash.intensity = FLASH * state.flash
			const ember = embers.step(dt, state.embers, state.burst, time)
			const bolt = bolts.step(dt, state.bolts, camera)
			return ember || bolt || state.flash > 0
		},
	}
}
