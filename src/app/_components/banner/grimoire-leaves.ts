// Folhas que viram no livro aberto: um pool pequeno de folhas, numa malha só, deformadas na CPU a cada quadro. Cada
// folha sai da pilha da direita, curva (a ponta atrasa e levanta) e pousa na pilha da esquerda. O ritmo vem de fora
// (o feitiço acelera de uma folha a cada 1,4 s até várias no ar). A folha tem frente e verso (duas camadas), e a
// sombra dela escurece as pilhas por baixo (cor por vértice). As aberturas se revezam: a folha leva na frente a página
// da direita atual e no verso a da esquerda da próxima; ao levantar, revela a próxima na pilha da direita, e ao pousar
// cobre a da esquerda.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three'
import { archHeight, gutterShade, PAGE, type Pile, showSpread, spreadUV } from './grimoire-pages'
import type { PaperBands } from './grimoire-textures'

// No ritmo mais rápido (uma folha a cada 0,1 s, cada uma em 0,35 s) ficam até 4 no ar.
const POOL = 6
// A primeira folha sai logo depois que o ritmo começa.
const FIRST_DELAY = 0.25
// Quanto a ponta atrasa em relação à raiz (fração do tempo da virada).
const LAG = 0.3
// Folga acima da pilha e meia espessura da folha (as duas camadas), para não brigar com o topo da pilha.
const LIFT = 0.004
const LAYER = 0.0015
// Força da sombra da folha sobre a pilha.
const SHADOW = 0.3

const S = PAGE.segments
const COLUMNS = S + 1
const PER_LAYER = COLUMNS * 2
const PER_LEAF = PER_LAYER * 2

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2)
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1)
const smoothstep = (a: number, b: number, x: number) => {
	const t = clamp01((x - a) / (b - a))
	return t * t * (3 - 2 * t)
}
// Quanto do caminho cada ponto da folha já andou: a raiz vai na frente, a ponta atrasa.
const progressAt = (t: number, u: number) => ease(clamp01((t - LAG * u) / (1 - LAG)))

// `hingeX`: x da dobradiça; `base`: altura do topo das pilhas junto à dobra (as duas ficam no mesmo nível aberto).
export type LeafFrame = { hingeX: number; base: number }

// Uma folha nova a cada `interval` segundos; cada uma vira em `duration` segundos.
export type LeafRhythm = { interval: number; duration: number }

export type Leaves = {
	geometry: BufferGeometry
	// Avança `dt` segundos. Com `rhythm`, solta folhas novas nesse ritmo; sem ele, as que estão no ar terminam no dobro
	// da velocidade do último ritmo (o livro vai fechar). Devolve se ainda há folha no ar.
	step: (dt: number, rhythm: LeafRhythm | null) => boolean
	// Há folha no ar (desde o último passo).
	readonly flying: boolean
	// Volta as duas pilhas para a primeira abertura (com o livro fechado, antes de um feitiço).
	restart: () => void
}

export function createLeaves(frame: LeafFrame, bands: PaperBands, piles: Pile[]): Leaves {
	const count = POOL * PER_LEAF
	const position = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
	const normal = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
	const color = new BufferAttribute(new Float32Array(count * 3).fill(1), 3).setUsage(DynamicDrawUsage)
	const uv = new BufferAttribute(new Float32Array(count * 2), 2).setUsage(DynamicDrawUsage)
	const index: number[] = []
	for (let leaf = 0; leaf < POOL; leaf++)
		for (let layer = 0; layer < 2; layer++) {
			const start = leaf * PER_LEAF + layer * PER_LAYER
			for (let i = 0; i < COLUMNS; i++) {
				if (i === S) continue
				const b = start + i * 2
				// Frente voltada para a normal da folha; o verso, com a ordem invertida, para o outro lado.
				if (layer) index.push(b, b + 3, b + 2, b, b + 1, b + 3)
				else index.push(b, b + 2, b + 3, b, b + 3, b + 1)
			}
		}
	const geometry = new BufferGeometry()
	geometry.setAttribute('position', position)
	geometry.setAttribute('normal', normal)
	geometry.setAttribute('color', color)
	geometry.setAttribute('uv', uv)
	geometry.setIndex(index)

	const ds = PAGE.width / S
	const hy = PAGE.height / 2
	// Inclinação do arco da pilha em cada segmento (a folha em repouso acompanha o topo da pilha).
	const rest = Array.from({ length: S }, (_, i) =>
		Math.atan2(archHeight((i + 1) / S) - archHeight(i / S), ds),
	)
	const leaves = Array.from({ length: POOL }, () => ({ t: 0, active: false, front: 0, back: 0 }))
	const { spreads } = bands
	const [left, right] = piles
	// Abertura no topo da pilha da direita.
	let current = 0

	// Frente: página da direita da abertura `front` (u de 0,5 a 1); verso: a da esquerda de `back` (u de 0,5 a 0),
	// como fica ao pousar.
	const printLeaf = (leaf: number, front: number, back: number) => {
		for (let layer = 0; layer < 2; layer++) {
			const cell = spreads[layer ? back : front]
			const start = leaf * PER_LEAF + layer * PER_LAYER
			for (let i = 0; i < COLUMNS; i++) {
				const x = layer ? 0.5 - (0.5 * i) / S : 0.5 + (0.5 * i) / S
				uv.setXY(start + i * 2, ...spreadUV(cell, x, 0))
				uv.setXY(start + i * 2 + 1, ...spreadUV(cell, x, 1))
			}
		}
		uv.needsUpdate = true
	}
	let clock = 0
	// Até a primeira folha sair, a espera é FIRST_DELAY, e não o intervalo do ritmo.
	let first = true
	let duration = 1

	const xs = new Float32Array(COLUMNS)
	const zs = new Float32Array(COLUMNS)
	const angles = new Float32Array(S)
	const pose = (leaf: number, t: number) => {
		const root = Math.PI * progressAt(t, 0)
		xs[0] = frame.hingeX + PAGE.gap * Math.cos(root)
		zs[0] = frame.base + LIFT
		for (let i = 0; i < S; i++) {
			const e = progressAt(t, (i + 0.5) / S)
			angles[i] = rest[i] + (Math.PI - 2 * rest[i]) * e
			xs[i + 1] = xs[i] + ds * Math.cos(angles[i])
			zs[i + 1] = zs[i] + ds * Math.sin(angles[i])
		}
		for (let i = 0; i < COLUMNS; i++) {
			const angle = (angles[Math.max(i - 1, 0)] + angles[Math.min(i, S - 1)]) / 2
			const nx = -Math.sin(angle)
			const nz = Math.cos(angle)
			const e = progressAt(t, i / S)
			const shade = gutterShade(i / S) + (0.92 - gutterShade(i / S)) * Math.sin(Math.PI * e)
			for (let layer = 0; layer < 2; layer++) {
				const sign = layer ? -1 : 1
				const offset = sign * LAYER
				for (let row = 0; row < 2; row++) {
					const v = leaf * PER_LEAF + layer * PER_LAYER + i * 2 + row
					position.setXYZ(v, xs[i] + nx * offset, row ? hy : -hy, zs[i] + nz * offset)
					normal.setXYZ(v, nx * sign, 0, nz * sign)
					color.setXYZ(v, shade, shade, shade)
				}
			}
		}
	}
	// Folha guardada: todos os vértices num ponto, nada é desenhado.
	const hide = (leaf: number) => {
		for (let v = leaf * PER_LEAF; v < (leaf + 1) * PER_LEAF; v++) position.setXYZ(v, 0, 0, 0)
	}
	for (let leaf = 0; leaf < POOL; leaf++) hide(leaf)

	// Sombra das folhas no ar sobre as pilhas: uma faixa junto à dobra que cresce conforme a folha deita.
	const shadePiles = () => {
		piles.forEach((pile, side) => {
			const attribute = pile.geometry.getAttribute('color')
			for (let v = 0; v < pile.stations.length; v++) {
				const u = pile.stations[v]
				if (u < 0) continue
				let shadow = 0
				for (const leaf of leaves) {
					if (!leaf.active) continue
					const angle = Math.PI * progressAt(leaf.t, 0.5)
					const lean = side ? Math.cos(angle) : -Math.cos(angle)
					const reach = Math.max(lean, 0) + 0.12
					shadow += SHADOW * Math.sin(angle) * (1 - smoothstep(reach - 0.1, reach + 0.05, u))
				}
				const shade = gutterShade(u) * (1 - Math.min(shadow, 0.6))
				attribute.setXYZ(v, shade, shade, shade)
			}
			attribute.needsUpdate = true
		})
	}

	let shadowed = false
	return {
		get flying() {
			return shadowed
		},
		geometry,
		restart() {
			current = 0
			for (const pile of piles) showSpread(pile, spreads[0])
		},
		step(dt, rhythm) {
			clock += dt
			if (rhythm) duration = rhythm.duration
			if (rhythm && clock >= (first ? FIRST_DELAY : rhythm.interval)) {
				const free = leaves.find((leaf) => !leaf.active)
				if (free) {
					const next = (current + 1) % spreads.length
					printLeaf(leaves.indexOf(free), current, next)
					showSpread(right, spreads[next])
					current = next
					free.back = next
					free.active = true
					free.t = 0
					clock = 0
					first = false
				}
			}
			let flying = false
			leaves.forEach((leaf, i) => {
				if (!leaf.active) return
				leaf.t += (dt / duration) * (rhythm ? 1 : 2)
				if (leaf.t >= 1) {
					showSpread(left, spreads[leaf.back])
					leaf.active = false
					hide(i)
				} else {
					pose(i, leaf.t)
					flying = true
				}
			})
			if (!rhythm) {
				// O ritmo acabou de parar (o livro vai fechar): o feitiço termina sempre na última abertura (o E final do
				// nome). Quantas folhas viraram depende dos quadros, então as pilhas saltam para ela: a da direita já, e a
				// da esquerda pelo verso das folhas que ainda estão no ar (ou já, se nenhuma está). No frenesi, com uma folha
				// a cada 0,08 s, o salto não aparece.
				const last = spreads.length - 1
				if (!first && current !== last) {
					current = last
					showSpread(right, spreads[last])
					const airborne = leaves.filter((leaf) => leaf.active)
					airborne.forEach((leaf) => {
						leaf.back = last
						printLeaf(leaves.indexOf(leaf), leaf.front, last)
					})
					if (!airborne.length) showSpread(left, spreads[last])
				}
				clock = 0
				first = true
			}
			if (flying || shadowed) {
				position.needsUpdate = normal.needsUpdate = color.needsUpdate = true
				shadePiles()
				shadowed = flying
			}
			return flying
		},
	}
}
