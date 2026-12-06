// Grimório procedural, fiel à referência (couro vermelho gasto, relevo gótico, tiras com fivela), com os metais em
// off-white no lugar do dourado e o símbolo próprio no medalhão. Sem arquivo de modelo: tudo sai de geometrias do
// three, mescladas por material para caber em poucas chamadas de desenho. A capa fica num Group com o pivô na
// dobradiça (borda da lombada), pronta para abrir.
import {
	ACESFilmicToneMapping,
	type BufferGeometry,
	Color,
	CylinderGeometry,
	DirectionalLight,
	ExtrudeGeometry,
	Float32BufferAttribute,
	Group,
	HemisphereLight,
	type Material,
	Mesh,
	MeshStandardMaterial,
	Object3D,
	Path,
	PlaneGeometry,
	PMREMGenerator,
	type Scene,
	Shape,
	SphereGeometry,
	TorusGeometry,
	Vector2,
	Vector3,
	type WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
	ARROWS,
	arrowOutline,
	BUTTONS,
	COVER,
	GEM,
	GEM_Y,
	KNOBS,
	LEAVES,
	leafOutline,
	MEDALLION,
	type Point,
	RIDGES,
	ridgeOutline,
	STRAP,
} from './grimoire-cover'
import { GRIMOIRE_BOOK, GRIMOIRE_SPINE_BULGE } from './grimoire-frame'
import { createLeaves, type Leaves } from './grimoire-leaves'
import { PAGE, type Pile, pileGeometry } from './grimoire-pages'
import { createSpellEffects, type SpellEffects } from './grimoire-spell-fx'
import type { GrimoireTextures, PaperBands } from './grimoire-textures'

const CW = COVER.width
const H = COVER.height
const T = COVER.thickness
const D = GRIMOIRE_BOOK.depth
const W = GRIMOIRE_BOOK.width
// Borda das capas junto à lombada: é a dobradiça.
const HINGE_X = -W / 2 + GRIMOIRE_SPINE_BULGE
// A lombada é meio cilindro achatado em x: só avança GRIMOIRE_SPINE_BULGE para fora.
const SPINE_SCALE = GRIMOIRE_SPINE_BULGE / (D / 2)
// Face da frente da capa, em z do Group da dobradiça.
const FRONT = T / 2
const STRAP_TOP = FRONT + 0.03 + STRAP.thickness

const OFF_WHITE = new Color().setHSL(220 / 360, 0.3, 0.96)
// Tom do desgaste: `top` multiplica a face de cima e `glint`, a aresta. No couro, a aresta fica mais clara e
// avermelhada. No metal, a face de cima é atenuada (o off-white não estoura sob a luz principal) e a aresta brilha.
type Tone = { top: number; glint: [number, number, number] }
const LEATHER_TONE: Tone = { top: 1, glint: [1.4, 0.85, 0.8] }
const METAL_TONE: Tone = { top: 0.7, glint: [1, 1, 1] }
const RING_TONE: Tone = { top: 0.4, glint: [0.8, 0.8, 0.8] }
const CRIMSON = '#ff003c'

// Estrela de 4 pontas do divisor do site (mesmo polígono do CSS, em frações de 0 a 1 com y para baixo).
const STAR: Point[] = [
	[0.5, 0],
	[0.61, 0.39],
	[1, 0.5],
	[0.61, 0.61],
	[0.5, 1],
	[0.39, 0.61],
	[0, 0.5],
	[0.39, 0.39],
]

type Pose = {
	x?: number
	y?: number
	z?: number
	rx?: number
	ry?: number
	rz?: number
	sx?: number
	sy?: number
	sz?: number
}

const dummy = new Object3D()

// Leva a geometria para a pose e deixa só posição, normal, uv e cor sem índice, para todas poderem ser mescladas.
function place(geometry: BufferGeometry, pose: Pose = {}): BufferGeometry {
	dummy.position.set(pose.x ?? 0, pose.y ?? 0, pose.z ?? 0)
	dummy.rotation.set(pose.rx ?? 0, pose.ry ?? 0, pose.rz ?? 0)
	dummy.scale.set(pose.sx ?? 1, pose.sy ?? 1, pose.sz ?? 1)
	dummy.updateMatrix()
	const flat = geometry.index ? geometry.toNonIndexed() : geometry
	for (const name of Object.keys(flat.attributes)) {
		if (!['position', 'normal', 'uv', 'color'].includes(name)) flat.deleteAttribute(name)
	}
	flat.clearGroups()
	return flat.applyMatrix4(dummy.matrix)
}

function merge(parts: BufferGeometry[]): BufferGeometry {
	const merged = mergeGeometries(parts)
	if (!merged) throw new Error('mergeGeometries')
	return merged
}

// UV plano na capa (coordenadas do Group da dobradiça: x de 0 a CW): o relevo pega a cor pintada sob ele.
function planar(geometry: BufferGeometry): BufferGeometry {
	const position = geometry.getAttribute('position')
	const uv = geometry.getAttribute('uv')
	for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / CW, (position.getY(i) + H / 2) / H)
	return geometry
}

// Desgaste que segue a curvatura, em cor por vértice (multiplica a textura). Na face de cima, a cor fica como está;
// no ombro do chanfro (normal ainda voltada para a frente) a aresta gasta clareia; descendo o chanfro ela volta a
// escurecer até o lado, que fica escuro perto do fundo, como sombra de contato e sujeira no encaixe (AO falso).
// `floor` é a altura do fundo (z da face onde a peça está apoiada).
function wear(geometry: BufferGeometry, floor = FRONT, { top, glint }: Tone = LEATHER_TONE): BufferGeometry {
	const normal = geometry.getAttribute('normal')
	const position = geometry.getAttribute('position')
	const colors = new Float32Array(position.count * 3)
	for (let i = 0; i < position.count; i++) {
		const nz = normal.getZ(i)
		const lift = Math.min(Math.max((position.getZ(i) - floor) / 0.035, 0), 1)
		const shade = (0.22 + 0.6 * lift) * top
		let color: number[] = [top, top, top]
		if (nz <= 0.25) color = [shade, shade, shade]
		else if (nz < 0.6) {
			const t = (nz - 0.25) / 0.35
			color = glint.map((g) => shade + (g - shade) * t)
		} else if (nz < 0.95) color = glint
		colors.set(color, i * 3)
	}
	geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
	return geometry
}

// `size`: quanto o chanfro avança para fora, em fração de `bevel`. Chanfro alto e estreito com vários segmentos dá
// um perfil de meia-cana (relevo esculpido, arredondado).
const relief = (depth: number, bevel = 0.006, curveSegments = 12, bevelSegments = 2, size = 0.8) => ({
	depth,
	bevelEnabled: true,
	bevelThickness: bevel,
	bevelSize: bevel * size,
	bevelSegments,
	curveSegments,
})

const polygon = (points: readonly Point[]) => new Shape(points.map(([x, y]) => new Vector2(x, y)))
const hole = (points: readonly Point[]) => new Path(points.map(([x, y]) => new Vector2(x, y)))

function rectRing(hw: number, hh: number, outer: number, inner: number): Shape {
	const shape = polygon([
		[-hw + outer, -hh + outer],
		[hw - outer, -hh + outer],
		[hw - outer, hh - outer],
		[-hw + outer, hh - outer],
	])
	shape.holes.push(
		hole([
			[-hw + inner, -hh + inner],
			[-hw + inner, hh - inner],
			[hw - inner, hh - inner],
			[hw - inner, -hh + inner],
		]),
	)
	return shape
}

function annulus(outer: number, inner: number): Shape {
	const shape = new Shape().absarc(0, 0, outer, 0, Math.PI * 2, false)
	shape.holes.push(new Path().absarc(0, 0, inner, 0, Math.PI * 2, true))
	return shape
}

function roundedRect(w: number, h: number, r: number, path: Path): Path {
	path.moveTo(-w / 2 + r, -h / 2)
	path.lineTo(w / 2 - r, -h / 2)
	path.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
	path.lineTo(w / 2, h / 2 - r)
	path.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
	path.lineTo(-w / 2 + r, h / 2)
	path.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r)
	path.lineTo(-w / 2, -h / 2 + r)
	path.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
	return path
}

// Moldura de cantos arredondados (fivelas, blocos do aro).
function frameShape(w: number, h: number, bar: number, r: number): Shape {
	const shape = roundedRect(w, h, r, new Shape()) as Shape
	shape.holes.push(roundedRect(w - 2 * bar, h - 2 * bar, Math.max(r - bar, 0.004), new Path()))
	return shape
}

// Meia esfera com a cúpula para +z.
const dome = (segments = 10) =>
	new SphereGeometry(1, segments, Math.ceil(segments / 2), 0, Math.PI * 2, 0, Math.PI / 2).rotateX(
		Math.PI / 2,
	)

function triangle(r: number): Point[] {
	return [90, 210, 330].map((deg) => [
		Math.cos((deg * Math.PI) / 180) * r,
		Math.sin((deg * Math.PI) / 180) * r,
	])
}

const star = (size: number, x: number, y: number) =>
	polygon(STAR.map(([px, py]) => [x + (px - 0.5) * size, y + (0.5 - py) * size]))

// Símbolo próprio do medalhão: triângulo de traço, círculo inscrito e, no lugar da linha vertical, uma varinha que
// sobe do meio da base até pouco acima do centro, com a estrela do site na ponta.
function symbolGeometry(): BufferGeometry {
	const { inradius, stroke } = MEDALLION
	const half = stroke / 2
	const frame = polygon(triangle(2 * (inradius + half)))
	frame.holes.push(hole(triangle(2 * (inradius - half))))
	const base = -inradius
	const tip = 0.04
	const wand = polygon([
		[-0.012, base],
		[0.012, base],
		[0.0045, tip],
		[-0.0045, tip],
	])
	return merge([
		place(new ExtrudeGeometry(frame, relief(0.014))),
		place(new ExtrudeGeometry(annulus(inradius + half, inradius - half), relief(0.014, 0.006, 24))),
		place(new ExtrudeGeometry(wand, relief(0.018, 0.004))),
		place(new ExtrudeGeometry(star(0.16, 0, tip + 0.04), relief(0.024, 0.005))),
	])
}

// Aro largo do medalhão com blocos em relevo alto, alternando "O" e "I" como na referência. O fundo do aro fica mais
// escuro que o topo dos blocos, como o canal da referência, para os blocos lerem mesmo de frente.
function ringGeometry(origin: Pose): BufferGeometry {
	const [inner, outer] = MEDALLION.ring
	const base = wear(
		place(new ExtrudeGeometry(annulus(outer, inner), relief(0.035, 0.012, 48)), origin),
		FRONT,
		RING_TONE,
	)
	const count = 24
	const r = (outer + inner) / 2
	const bar = polygon([
		[-0.009, -0.026],
		[0.009, -0.026],
		[0.009, 0.026],
		[-0.009, 0.026],
	])
	const blocks = Array.from({ length: count }, (_, i) => {
		const a = (i / count) * Math.PI * 2 + Math.PI / 2
		const shape = i % 2 ? bar : frameShape(0.075, 0.052, 0.014, 0.014)
		const block = place(new ExtrudeGeometry(shape, relief(0.012, 0.007, 3, 1)), {
			x: Math.cos(a) * r,
			y: Math.sin(a) * r,
			z: 0.047,
			rz: a - Math.PI / 2,
		})
		return wear(place(block, origin), FRONT + 0.047, METAL_TONE)
	})
	return merge([base, ...blocks])
}

// Lua crescente aberta para `dir` (1 = direita): o círculo menos um círculo deslocado.
function crescent(r: number, dir: number): Shape {
	const d = r * 0.55
	const ri = r * 0.85
	const ix = (r * r - ri * ri + d * d) / (2 * d)
	const iy = Math.sqrt(Math.max(r * r - ix * ix, 0))
	const outerStart = Math.atan2(iy, ix)
	const innerStart = Math.atan2(iy, ix - d)
	const n = 16
	const points: Point[] = []
	for (let i = 0; i <= n; i++) {
		const a = outerStart + ((Math.PI * 2 - 2 * outerStart) * i) / n
		points.push([Math.cos(a) * r * dir, Math.sin(a) * r])
	}
	for (let i = 0; i <= n; i++) {
		const a = Math.PI * 2 - innerStart - ((Math.PI * 2 - 2 * innerStart) * i) / n
		points.push([(d + Math.cos(a) * ri) * dir, Math.sin(a) * ri])
	}
	return polygon(points)
}

// Bolinhas e luas acima (side 1) e abaixo (side -1) do medalhão, em coordenadas centradas na capa.
function ornament(side: number): BufferGeometry[] {
	const y = 0.79 * side
	return [
		place(dome(12), { y: y + 0.03 * side, sx: 0.03, sy: 0.03, sz: 0.026 }),
		place(dome(12), { y: y - 0.03 * side, sx: 0.024, sy: 0.024, sz: 0.02 }),
		place(new ExtrudeGeometry(crescent(0.03, -1), relief(0.012, 0.005, 4)), { x: -0.055, y }),
		place(new ExtrudeGeometry(crescent(0.03, 1), relief(0.012, 0.005, 4)), { x: 0.055, y }),
	]
}

// Cantoneira em "L" com degrau. Quina na origem, braços em +x e +y.
const CORNER: Point[] = [
	[0, 0],
	[0.19, 0],
	[0.19, 0.045],
	[0.095, 0.045],
	[0.095, 0.07],
	[0.07, 0.07],
	[0.07, 0.095],
	[0.045, 0.095],
	[0.045, 0.19],
	[0, 0.19],
]

type Materials = Record<'cover' | 'leather' | 'paper' | 'metal' | 'strap' | 'strapBody', Material>

function createMaterials(textures: GrimoireTextures): Materials {
	// A aspereza vem do mapa (canal verde) multiplicado por `roughness: 1`.
	const painted = ({ color, normal, roughness }: GrimoireTextures['cover']) => ({
		map: color,
		normalMap: normal,
		roughnessMap: roughness,
		roughness: 1,
		// Verniz: reflexo da sala mais forte que o padrão, como uma camada de verniz sobre o couro.
		envMapIntensity: 1.3,
	})
	// A tira é mais clara: com o mesmo reflexo do painel ela desbota para rosa.
	const strap = { ...painted(textures.strap), envMapIntensity: 0.9 }
	return {
		cover: new MeshStandardMaterial({ ...painted(textures.cover), vertexColors: true }),
		leather: new MeshStandardMaterial(painted(textures.leather)),
		// Papel, corte das folhas e guarda num atlas só; a cor por vértice traz a sombra da dobra e das folhas.
		paper: new MeshStandardMaterial({ map: textures.paper.texture, roughness: 0.9, vertexColors: true }),
		// Metal polido e gasto: off-white sujo, aspereza variando, reflexos da sala e o desgaste por vértice
		// (cúpulas com gradiente, aresta clara, encaixe escuro).
		metal: new MeshStandardMaterial({
			color: OFF_WHITE,
			map: textures.metal.color,
			roughnessMap: textures.metal.roughness,
			roughness: 1,
			metalness: 0.85,
			envMapIntensity: 0.9,
			vertexColors: true,
		}),
		strap: new MeshStandardMaterial({ ...strap, vertexColors: true }),
		strapBody: new MeshStandardMaterial(strap),
	}
}

// Forro da capa: couro escuro da guarda, que aparece em volta da pilha da esquerda quando o livro abre.
function liningGeometry(bands: PaperBands): BufferGeometry {
	const geometry = place(new PlaneGeometry(CW - 0.03, H - 0.03), {
		x: CW / 2,
		z: -T / 2 - 0.002,
		ry: Math.PI,
	})
	const uv = geometry.getAttribute('uv')
	const [v0, v1] = bands.lining
	for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * (v1 - v0))
	geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3))
	return geometry
}

// Capa da frente, em coordenadas do Group da dobradiça: x de 0 (lombada) a CW, z = 0 no meio da espessura.
function buildCover(m: Materials, bands: PaperBands): { cover: Group; pile: Pile } {
	const cover = new Group()
	cover.position.set(HINGE_X, 0, COVER_Z.closed)
	// Do desenho da capa (centrado) para o Group.
	const at = (x: number, y: number, z = FRONT): Pose => ({ x: x + CW / 2, y, z })
	const raised = (outline: Point[], depth: number) =>
		wear(place(new ExtrudeGeometry(polygon(outline), relief(depth, 0.017, 1, 3, 0.5)), at(0, 0)))

	// Couro: placa, aro externo, faixa interna, cantoneiras, aro do medalhão, ornamentos góticos, botões e calombos.
	const corners = [
		[-1, -1, 0],
		[1, -1, Math.PI / 2],
		[1, 1, Math.PI],
		[-1, 1, -Math.PI / 2],
	].map(([sx, sy, rz]) =>
		wear(
			place(new ExtrudeGeometry(polygon(CORNER), relief(0.024, 0.014, 1, 3, 0.6)), {
				...at(sx * (CW / 2 - 0.005), sy * (H / 2 - 0.005), FRONT + 0.005),
				rz,
			}),
			FRONT + 0.005,
		),
	)
	const leather = [
		wear(place(new RoundedBoxGeometry(CW, H, T, 2, 0.03), { x: CW / 2 }), -Infinity),
		wear(
			place(
				new ExtrudeGeometry(rectRing(CW / 2, H / 2, 0.004, COVER.rim), relief(0.024, 0.016, 1, 3, 0.6)),
				at(0, 0),
			),
		),
		wear(
			place(
				new ExtrudeGeometry(
					rectRing(CW / 2, H / 2, COVER.track, COVER.inner),
					relief(0.016, 0.013, 1, 3, 0.6),
				),
				at(0, 0),
			),
		),
		...corners,
		wear(
			place(
				new ExtrudeGeometry(
					annulus(MEDALLION.surround[1], MEDALLION.surround[0]),
					relief(0.014, 0.012, 40, 3, 0.6),
				),
				at(0, MEDALLION.y),
			),
		),
		...RIDGES.map((r) => raised(ridgeOutline(r), 0.012)),
		...ARROWS.map((a) => raised(arrowOutline(a), 0.01)),
		...LEAVES.map((l) => raised(leafOutline(l), 0.004)),
		...BUTTONS.flatMap(([x, y]) => [
			wear(place(new TorusGeometry(0.042, 0.013, 8, 20), at(x, y, FRONT + 0.004))),
			wear(place(dome(), { ...at(x, y), sx: 0.025, sy: 0.025, sz: 0.026 })),
		]),
		...KNOBS.map(([x, y]) => wear(place(dome(), { ...at(x, y), sx: 0.032, sy: 0.032, sz: 0.03 }))),
		// Gema crimson abaixo do medalhão: a cor vem pintada na textura da capa.
		wear(
			place(new ExtrudeGeometry(polygon(GEM), relief(0.012, 0.012, 1)), at(0, GEM_Y, FRONT + 0.01)),
			FRONT + 0.01,
		),
	].map(planar)
	cover.add(new Mesh(merge(leather), m.cover))

	// Por dentro: a pilha de páginas da esquerda, presa à capa, e o forro de couro em volta dela.
	const left = pileGeometry(
		{ point: (s, y, up) => new Vector3(PAGE.gap + s, y, -T / 2 - up), up: new Vector3(0, 0, -1) },
		-1,
		bands,
	)
	// A pilha vem primeiro na malha: os índices dos vértices dela (stations) continuam valendo.
	const pile: Pile = { geometry: merge([left.geometry, liningGeometry(bands)]), stations: left.stations }
	cover.add(new Mesh(pile.geometry, m.paper))

	// Metal off-white: aro e símbolo do medalhão, ornamentos, cravos e argolas.
	const rivet = (x: number, y: number, r: number, z = FRONT) =>
		wear(place(dome(), { ...at(x, y, z), sx: r, sy: r, sz: r * 0.8 }), z, METAL_TONE)
	const discRivets: Point[] = [
		[-0.13, 0.22],
		[0.13, 0.22],
		[0, -0.25],
		[-0.24, -0.17],
		[0.24, -0.17],
	]
	const metal = [
		wear(place(symbolGeometry(), at(0, MEDALLION.y)), FRONT, METAL_TONE),
		...[1, -1].flatMap(ornament).map((g) => wear(place(g, at(0, 0)), FRONT, METAL_TONE)),
		...discRivets.map(([x, y]) => rivet(x, y + MEDALLION.y, 0.02)),
		// Cravos pequenos ao longo da moldura.
		...[-0.45, -0.2, 0.2, 0.45].flatMap((x) => [
			rivet(x, H / 2 - 0.088, 0.019),
			rivet(x, -H / 2 + 0.088, 0.019),
		]),
		...[0.12, 0.78, -0.12, -0.78].flatMap((y) => [rivet(-0.6225, y, 0.019), rivet(0.6225, y, 0.019)]),
		// Cravos grandes das tiras.
		rivet(-0.53, STRAP.y, 0.048, STRAP_TOP),
		rivet(-0.53, -STRAP.y, 0.048, STRAP_TOP),
		rivet(0.52, STRAP.y, 0.046, STRAP_TOP),
		rivet(0.47, -STRAP.y, 0.044, STRAP_TOP),
		rivet(0.6, -STRAP.y, 0.044, STRAP_TOP),
		// Rebite em cada cantoneira.
		...[
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		].map(([sx, sy]) => rivet(sx * (CW / 2 - 0.135), sy * (H / 2 - 0.028), 0.022, FRONT + 0.04)),
		// Argolas grossas na borda da frente, onde as tiras da direita se prendem.
		...[STRAP.y, -STRAP.y].map((y) =>
			wear(
				place(new TorusGeometry(0.11, 0.022, 10, 24, Math.PI), { x: CW + 0.05, y, rz: -Math.PI / 2 }),
				-Infinity,
				METAL_TONE,
			),
		),
	]
	cover.add(new Mesh(merge([ringGeometry(at(0, MEDALLION.y)), ...metal]), m.metal))

	// Tiras de couro vermelho: as da esquerda vêm da lombada; as da direita passam por um passador até a argola.
	const strapFloor = FRONT + 0.03
	const strap = (length: number, x: number, y: number) =>
		wear(
			place(
				new RoundedBoxGeometry(length, STRAP.height, STRAP.thickness, 2, 0.012),
				at(x, y, strapFloor + STRAP.thickness / 2),
			),
			strapFloor,
		)
	const straps = [STRAP.y, -STRAP.y].flatMap((y) => [
		strap(0.32, -CW / 2 + 0.16, y),
		strap(0.36, CW / 2 - 0.14, y),
		wear(
			place(new RoundedBoxGeometry(0.04, STRAP.height, T + 0.1, 2, 0.012), { x: CW + 0.01, y }),
			-Infinity,
		),
		wear(
			place(new RoundedBoxGeometry(0.045, STRAP.height + 0.05, 0.05, 2, 0.012), at(0.66, y, FRONT + 0.05)),
			strapFloor,
		),
	])
	cover.add(new Mesh(merge(straps), m.strap))

	return { cover, pile }
}

// Corpo: contracapa com as tiras de baixo e a pilha de páginas da direita.
function buildBody(m: Materials, bands: PaperBands): { body: Group; pile: Pile } {
	const body = new Group()
	body.add(
		new Mesh(
			place(new RoundedBoxGeometry(CW, H, T, 2, 0.03), { x: HINGE_X + CW / 2, z: -D / 2 + T / 2 }),
			m.leather,
		),
		new Mesh(
			merge(
				[STRAP.y, -STRAP.y].map((y) =>
					place(new RoundedBoxGeometry(0.32, STRAP.height, STRAP.thickness, 2, 0.012), {
						x: HINGE_X + 0.16,
						y,
						z: -D / 2 - STRAP.thickness / 2,
					}),
				),
			),
			m.strapBody,
		),
	)
	const pile = pileGeometry(
		{
			point: (s, y, up) => new Vector3(HINGE_X + PAGE.gap + s, y, -D / 2 + T + up),
			up: new Vector3(0, 0, 1),
		},
		1,
		bands,
	)
	body.add(new Mesh(pile.geometry, m.paper))
	return { body, pile }
}

// Lombada com placa oval, faixas, fivelas e cravos. O Group tem o pivô na aresta de baixo da lombada (junto à
// contracapa) e se achata em z quando o livro abre, com a aresta de cima presa à dobradiça da capa que desce. Dentro
// dele, as peças ficam nas coordenadas do livro.
function buildSpine(m: Materials): Group {
	const spine = new Group()
	spine.position.set(HINGE_X, 0, -D / 2)
	const body = new Group()
	body.position.set(-HINGE_X, 0, D / 2)
	spine.add(body)
	const spineX = -W / 2
	// Superfície da lombada na profundidade z.
	const spineAt = (z: number) =>
		HINGE_X - GRIMOIRE_SPINE_BULGE * Math.sqrt(Math.max(1 - (z / (D / 2)) ** 2, 0))
	const band = (y: number, height: number, lift: number) => {
		const r = D / 2 + lift
		return place(new CylinderGeometry(r, r, height, 20, 1, true, Math.PI, Math.PI), {
			x: HINGE_X,
			y,
			sx: (GRIMOIRE_SPINE_BULGE + lift) / r,
		})
	}

	body.add(
		new Mesh(
			place(new CylinderGeometry(D / 2, D / 2, H - 0.01, 20, 1, false, Math.PI, Math.PI), {
				x: HINGE_X,
				sx: SPINE_SCALE,
			}),
			m.leather,
		),
	)

	// Placa oval: UV esticado no retângulo dela, para pegar a borda clara e o centro escuro da textura da tira.
	const oval = new ExtrudeGeometry(
		new Shape().absellipse(0, 0, 0.15, 0.34, 0, Math.PI * 2, false, 0),
		relief(0.02, 0.012, 32),
	)
	const ovalPosition = oval.getAttribute('position')
	const ovalUv = oval.getAttribute('uv')
	for (let i = 0; i < ovalPosition.count; i++) {
		ovalUv.setXY(i, ovalPosition.getX(i) / 0.3 + 0.5, ovalPosition.getY(i) / 0.68 + 0.5)
	}
	body.add(
		new Mesh(
			merge([
				band(H / 2 - 0.06, 0.1, 0.012),
				band(-H / 2 + 0.06, 0.1, 0.012),
				band(STRAP.y, STRAP.height, 0.035),
				band(-STRAP.y, STRAP.height, 0.035),
				place(oval, { x: spineX + 0.012, ry: -Math.PI / 2 }),
			]),
			m.strapBody,
		),
	)

	// As peças de metal da lombada recebem o desgaste montadas de frente (cúpula para +z) e só depois giram para -x.
	const onSpine = (geometry: BufferGeometry, floor: number, pose: Pose) =>
		place(wear(geometry, floor, METAL_TONE), { ry: -Math.PI / 2, ...pose })
	const stud = (y: number, z: number, r: number, lift = 0) =>
		onSpine(place(dome(), { sx: r, sy: r, sz: r * 0.8 }), 0, { x: spineAt(z) - lift, y, z })
	const small = [0.86, 0.75, 0.42, -0.42, -0.75, -0.86].flatMap((y) => [
		stud(y, 0.1, 0.013),
		stud(y, -0.1, 0.013),
	])
	body.add(
		new Mesh(
			merge([
				...[STRAP.y, -STRAP.y].flatMap((y) => [
					// Fivela grande por cima da tira, com o cravo no meio.
					onSpine(
						new ExtrudeGeometry(frameShape(0.24, 0.27, 0.032, 0.05), relief(0.016, 0.012, 6, 3, 0.6)),
						-0.012,
						{ x: spineAt(0.04) - 0.04, y, z: 0.04 },
					),
					stud(y, 0.04, 0.05, 0.04),
				]),
				stud(0.2, 0, 0.045, 0.035),
				stud(-0.2, 0, 0.045, 0.035),
				onSpine(new ExtrudeGeometry(star(0.1, 0, 0), relief(0.01, 0.005, 1, 2)), -0.005, {
					x: spineX - 0.03,
				}),
				...small,
			]),
			m.metal,
		),
	)
	return spine
}

export type GrimoireModel = {
	root: Group
	// Capa da frente, com o pivô na dobradiça (gira em y para abrir).
	cover: Group
	// Lombada, com o pivô na aresta de baixo (achata em z quando a capa desce).
	spine: Group
	// Folhas que viram no livro aberto.
	leaves: Leaves
	// Brasas, raios e clarão do feitiço, sobre as páginas abertas.
	effects: SpellEffects
}

// Poses da capa: fechada, a face de dentro encosta no miolo; aberta, a capa deita no nível da contracapa, com as
// duas pilhas de páginas lado a lado na mesma altura.
export const COVER_Z = { closed: D / 2 - T / 2, open: -D / 2 + T / 2 } as const

export function buildGrimoire(textures: GrimoireTextures): GrimoireModel {
	const materials = createMaterials(textures)
	const root = new Group()
	const { cover, pile: left } = buildCover(materials, textures.paper.bands)
	const { body, pile: right } = buildBody(materials, textures.paper.bands)
	const spine = buildSpine(materials)
	const spread = { hingeX: HINGE_X, base: -D / 2 + T + PAGE.thickness }
	const leaves = createLeaves(spread, textures.paper.bands, [left, right])
	const effects = createSpellEffects(spread)
	const leafMesh = new Mesh(leaves.geometry, materials.paper)
	// Os vértices mudam a cada quadro: a esfera de recorte calculada uma vez não vale.
	leafMesh.frustumCulled = false
	body.add(leafMesh, effects.object)
	root.add(body, spine, cover)
	return { root, cover, spine, leaves, effects }
}

// Luz quente rasante do alto à esquerda (o relevo projeta a sombra para a direita e para baixo); preenchimento frio e
// fraco de frente; contorno crimson atrás à direita; um recorte branco de cima, que acende as arestas dos metais;
// reflexos de uma sala neutra.
export function lightGrimoire(scene: Scene, renderer: WebGLRenderer): void {
	renderer.toneMapping = ACESFilmicToneMapping
	renderer.toneMappingExposure = 0.95
	scene.add(new HemisphereLight('#fff4ee', '#2a0008', 0.22))
	const key = new DirectionalLight('#fff1e6', 3)
	key.position.set(-4.5, 2.6, 2)
	const fill = new DirectionalLight('#cdd6ff', 0.4)
	fill.position.set(2, -0.5, 5)
	const rim = new DirectionalLight(CRIMSON, 2.6)
	rim.position.set(3, 1, -4)
	const top = new DirectionalLight('#ffffff', 0.7)
	top.position.set(1, 5, -1)
	scene.add(key, fill, rim, top)
	const pmrem = new PMREMGenerator(renderer)
	scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
	scene.environmentIntensity = 0.5
	pmrem.dispose()
}
