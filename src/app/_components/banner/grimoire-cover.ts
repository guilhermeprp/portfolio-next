// Desenho da capa do grimório, em coordenadas centradas na capa (x para a direita, y para cima, em unidades da cena).
// A geometria (grimoire-model.ts) levanta o relevo destas formas e a textura (grimoire-textures.ts) pinta as mesmas
// formas por baixo, para cor, sombra e desgaste caírem no lugar certo.
import { GRIMOIRE_BOOK, GRIMOIRE_COVER_WIDTH } from './grimoire-frame'

export type Point = readonly [number, number]

export const COVER = {
	width: GRIMOIRE_COVER_WIDTH,
	height: GRIMOIRE_BOOK.height,
	// Espessura de cada capa.
	thickness: 0.09,
	// Aro externo elevado (largura), faixa com cravos e borda interna elevada (de TRACK a INNER).
	rim: 0.045,
	track: 0.13,
	inner: 0.16,
} as const

// Poses da capa: fechada, a face de dentro encosta no miolo; aberta, a capa deita no nível da contracapa, com as
// duas pilhas de páginas lado a lado na mesma altura.
export const COVER_Z = {
	closed: GRIMOIRE_BOOK.depth / 2 - COVER.thickness / 2,
	open: -GRIMOIRE_BOOK.depth / 2 + COVER.thickness / 2,
} as const

export const MEDALLION = {
	y: 0.02,
	// Aro largo off-white e o aro de couro em volta dele.
	ring: [0.365, 0.455] as const,
	surround: [0.485, 0.515] as const,
	// Raio interno do triângulo do símbolo (e raio do círculo inscrito), na linha de centro do traço.
	inradius: 0.15,
	stroke: 0.025,
} as const

export const STRAP = { y: 0.58, height: 0.14, thickness: 0.035 } as const

// Relevo em traço, com largura que vai de w0 a w1 ao longo do caminho.
export type Ridge = { points: Point[]; w0: number; w1: number }

export function bezier(p0: Point, c: Point, p1: Point, n = 14): Point[] {
	return Array.from({ length: n + 1 }, (_, i) => {
		const t = i / n
		const a = (1 - t) ** 2
		const b = 2 * (1 - t) * t
		const d = t * t
		return [a * p0[0] + b * c[0] + d * p1[0], a * p0[1] + b * c[1] + d * p1[1]] as const
	})
}

const flipX = (p: Point): Point => [-p[0], p[1]]
const flipY = (p: Point): Point => [p[0], -p[1]]

// Uma forma de cima à esquerda vira quatro: espelhada no x e no y.
function quarter<T>(items: T[], map: (item: T, flip: (p: Point) => Point) => T): T[] {
	const half = [...items, ...items.map((item) => map(item, flipX))]
	return [...half, ...half.map((item) => map(item, flipY))]
}

const mapRidge = (r: Ridge, flip: (p: Point) => Point): Ridge => ({ ...r, points: r.points.map(flip) })

// Arco em "M" sobre o medalhão (e o espelho embaixo).
const ARCH: Ridge = {
	points: [
		[-0.34, 0.39],
		[-0.15, 0.7],
		[0, 0.57],
		[0.15, 0.7],
		[0.34, 0.39],
	],
	w0: 0.032,
	w1: 0.032,
}

// Chifres, gavinha do canto, pontas e espinho lateral, desenhados no canto de cima à esquerda.
const CORNER_RIDGES: Ridge[] = [
	{ points: bezier([-0.42, 0.27], [-0.6, 0.46], [-0.4, 0.66]), w0: 0.045, w1: 0.006 },
	{ points: bezier([-0.55, 0.47], [-0.48, 0.8], [-0.2, 0.84]), w0: 0.03, w1: 0.03 },
	{ points: bezier([-0.27, 0.62], [-0.25, 0.54], [-0.19, 0.49], 6), w0: 0.035, w1: 0.004 },
	{ points: bezier([-0.5, 0.2], [-0.46, 0.12], [-0.47, 0.03], 8), w0: 0.03, w1: 0.004 },
	{ points: bezier([-0.36, 0.47], [-0.29, 0.55], [-0.33, 0.62], 8), w0: 0.016, w1: 0.016 },
]

export const RIDGES: Ridge[] = [ARCH, mapRidge(ARCH, flipY), ...quarter(CORNER_RIDGES, mapRidge)]

// Direção espelhada junto com a forma.
function flipAngle(angle: number, flip: (p: Point) => Point): number {
	const [dx, dy] = flip([Math.cos(angle), Math.sin(angle)])
	return Math.atan2(dy, dx)
}

// Pontas de seta: posição da ponta e direção (radianos).
export type Arrow = { at: Point; angle: number; size: number }
const mapArrow = (a: Arrow, flip: (p: Point) => Point): Arrow => ({
	...a,
	at: flip(a.at),
	angle: flipAngle(a.angle, flip),
})
export const ARROWS: Arrow[] = quarter(
	[
		{ at: [-0.36, 0.67], angle: 2.2, size: 0.06 },
		{ at: [-0.53, 0.33], angle: 2.6, size: 0.05 },
	],
	mapArrow,
)

// Folhas recortadas ao lado dos chifres: centro, ângulo do eixo e comprimento.
export type Leaf = { at: Point; angle: number; length: number }
const mapLeaf = (l: Leaf, flip: (p: Point) => Point): Leaf => ({
	...l,
	at: flip(l.at),
	angle: flipAngle(l.angle, flip),
})
export const LEAVES: Leaf[] = quarter([{ at: [-0.45, 0.55], angle: 2.0, length: 0.13 }], mapLeaf)

// Botões com anel nas faixas laterais e calombos de couro nos lóbulos dos cantos e no meio das laterais.
export const BUTTONS: Point[] = quarter<Point>([[-0.6225, 0.3]], (p, flip) => flip(p))
export const KNOBS: Point[] = [
	...quarter<Point>([[-0.3, 0.73]], (p, flip) => flip(p)),
	[-0.6225, 0],
	[0.6225, 0],
]

// Gavinhas finas (só no normal map e na cor): curvas soltas nos lóbulos.
export const TENDRILS: Point[][] = quarter(
	[
		bezier([-0.5, 0.52], [-0.36, 0.78], [-0.24, 0.78], 12),
		bezier([-0.52, 0.42], [-0.62, 0.62], [-0.5, 0.74], 10),
	],
	(points, flip) => points.map(flip),
)

// ---------- Contornos (usados pela geometria e pela textura) ----------

// Contorno de um traço com largura variável: um lado na ida e o outro na volta.
export function ridgeOutline({ points, w0, w1 }: Ridge): Point[] {
	const left: Point[] = []
	const right: Point[] = []
	points.forEach((p, i) => {
		const a = points[Math.max(i - 1, 0)]
		const b = points[Math.min(i + 1, points.length - 1)]
		const tx = b[0] - a[0]
		const ty = b[1] - a[1]
		const length = Math.hypot(tx, ty) || 1
		const w = (w0 + ((w1 - w0) * i) / (points.length - 1)) / 2
		left.push([p[0] - (ty / length) * w, p[1] + (tx / length) * w])
		right.push([p[0] + (ty / length) * w, p[1] - (tx / length) * w])
	})
	return [...left, ...right.reverse()]
}

const rotate = ([x, y]: Point, angle: number, [cx, cy]: Point): Point => [
	cx + x * Math.cos(angle) - y * Math.sin(angle),
	cy + x * Math.sin(angle) + y * Math.cos(angle),
]

// Ponta de seta com entalhe atrás, apontando para `angle`.
export function arrowOutline({ at, angle, size }: Arrow): Point[] {
	const shape: Point[] = [
		[0, 0],
		[-size, size * 0.45],
		[-size * 0.7, 0],
		[-size, -size * 0.45],
	]
	return shape.map((p) => rotate(p, angle, at))
}

// Folha recortada: dois arcos com três dentes de cada lado.
export function leafOutline({ at, angle, length }: Leaf): Point[] {
	const n = 12
	const half = length / 2
	const side = (sign: number) =>
		Array.from({ length: n + 1 }, (_, i) => {
			const t = i / n
			const tooth = i % 4 === 2 ? 0.35 : 0
			const w = Math.sin(Math.PI * t) * length * 0.22 * (1 + tooth)
			return [-half + t * length, sign * w] as Point
		})
	const outline = [...side(1), ...side(-1).reverse().slice(1, -1)]
	return outline.map((p) => rotate(p, angle, at))
}

// Gema crimson abaixo do medalhão (losango, centrado em 0, GEM_Y).
export const GEM_Y = -0.63
export const GEM: Point[] = [
	[0, 0.075],
	[0.032, 0],
	[0, -0.075],
	[-0.032, 0],
]
