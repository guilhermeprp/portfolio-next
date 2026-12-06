// Miolo do grimório em duas pilhas de páginas, uma em cada metade do livro: a da direita sobre a contracapa, a da
// esquerda presa por dentro da capa (vai junto quando ela abre). Cada pilha tem o topo em arco, como um livro aberto
// de verdade (a página sobe da dobra e assenta), e o corte das folhas nas três bordas que aparecem.
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { COVER } from './grimoire-cover'
import type { PaperBands } from './grimoire-textures'

// Páginas menores que a capa: a borda de couro aparece em volta, como num livro de verdade.
export const PAGE = {
	width: COVER.width - 0.14,
	height: COVER.height - 0.2,
	// Distância da dobradiça até o começo da página.
	gap: 0.02,
	// Grossura de cada pilha e altura do arco do topo (as duas pilhas, com os arcos, enchem o miolo fechado).
	thickness: 0.135,
	arch: 0.05,
	segments: 16,
} as const

// Altura do topo da página a uma fração `u` da largura, a partir da dobra: sobe em quarto de seno até 30% e cai de
// leve até a borda.
export function archHeight(u: number): number {
	return PAGE.arch * Math.sin((Math.min(u / 0.3, 1) * Math.PI) / 2) * (1 - 0.25 * u * u)
}

// Sombra da dobra: a página escurece ao descer para a lombada.
export function gutterShade(u: number): number {
	const t = Math.min(u / 0.22, 1)
	return 0.5 + 0.5 * t * t * (3 - 2 * t)
}

// Ponto da pilha em coordenadas próprias: `s` ao longo da página (a partir da dobra), `y` na altura do livro, `up`
// acima da base. Cada pilha leva esse ponto para o lugar dela.
export type PileFrame = { point: (s: number, y: number, up: number) => Vector3; up: Vector3 }

export type Pile = {
	geometry: BufferGeometry
	// Fração da largura de cada vértice do topo (-1 nas bordas), para a sombra das folhas que viram.
	stations: Float32Array
}

export function pileGeometry(frame: PileFrame, side: 1 | -1, bands: PaperBands): Pile {
	const { width, height, thickness, segments } = PAGE
	const hy = height / 2
	const top = thickness + PAGE.arch
	const positions: number[] = []
	const normals: number[] = []
	const uvs: number[] = []
	const colors: number[] = []
	const stations: number[] = []
	const edgeV = bands.edge
	const spreadV = (y: number) => bands.spread[0] + (y / height + 0.5) * (bands.spread[1] - bands.spread[0])
	const edgeU = (up: number) => Math.min(Math.max(up / top, 0.001), 0.999)

	type Vertex = { s: number; y: number; up: number; uv: [number, number]; color: number; u: number }
	// Um triângulo com a normal pedida; a ordem dos vértices se ajusta para a face apontar para ela (a pilha da
	// esquerda é espelhada).
	const triangle = (vertices: [Vertex, Vertex, Vertex], normal: Vector3) => {
		const [a, b, c] = vertices.map((v) => frame.point(v.s, v.y, v.up))
		const facing = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).dot(normal)
		const order = facing < 0 ? [0, 2, 1] : [0, 1, 2]
		const points = [a, b, c]
		for (const i of order) {
			const v = vertices[i]
			positions.push(...points[i].toArray())
			normals.push(...normal.toArray())
			uvs.push(...v.uv)
			colors.push(v.color, v.color, v.color)
			stations.push(v.u)
		}
	}
	const quad = (a: Vertex, b: Vertex, c: Vertex, d: Vertex, normal: Vector3) => {
		triangle([a, b, c], normal)
		triangle([a, c, d], normal)
	}

	const s = (i: number) => (width * i) / segments
	const up = (i: number) => thickness + archHeight(i / segments)
	const topVertex = (i: number, y: number): Vertex => ({
		s: s(i),
		y,
		up: up(i),
		uv: [0.5 + (side * 0.5 * i) / segments, spreadV(y)],
		color: gutterShade(i / segments),
		u: i / segments,
	})
	const edgeVertex = (i: number, y: number, height: number): Vertex => ({
		s: s(i),
		y,
		up: height,
		uv: [edgeU(height), edgeV],
		color: 1,
		u: -1,
	})
	for (let i = 0; i < segments; i++) {
		// Topo: normal da inclinação do arco, levada para o lugar da pilha.
		const slope = (up(i + 1) - up(i)) / (s(i + 1) - s(i))
		const along = frame.point(1, 0, 0).sub(frame.point(0, 0, 0))
		const normal = frame.up.clone().sub(along.multiplyScalar(slope)).normalize()
		quad(topVertex(i, -hy), topVertex(i + 1, -hy), topVertex(i + 1, hy), topVertex(i, hy), normal)
		// Corte de cima e de baixo, da base ao arco.
		for (const y of [-hy, hy]) {
			const outward = frame
				.point(0, y, 0)
				.sub(frame.point(0, 0, 0))
				.normalize()
			quad(
				edgeVertex(i, y, 0),
				edgeVertex(i + 1, y, 0),
				edgeVertex(i + 1, y, up(i + 1)),
				edgeVertex(i, y, up(i)),
				outward,
			)
		}
	}
	// Corte da frente (a borda oposta à lombada).
	const fore = frame
		.point(1, 0, 0)
		.sub(frame.point(0, 0, 0))
		.normalize()
	const end = segments
	quad(
		edgeVertex(end, -hy, 0),
		edgeVertex(end, hy, 0),
		edgeVertex(end, hy, up(end)),
		edgeVertex(end, -hy, up(end)),
		fore,
	)

	const geometry = new BufferGeometry()
	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
	geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
	geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
	geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
	return { geometry, stations: Float32Array.from(stations) }
}
