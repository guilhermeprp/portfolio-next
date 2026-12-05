// Grimório procedural, sem arquivo de modelo: capas, lombada, miolo, ferragens, tiras e medalhão saem de geometrias do
// three, mescladas por material para caber em poucas chamadas de desenho. A capa fica num Group com o pivô na
// dobradiça (borda da lombada), pronta para abrir.
import {
	type BufferGeometry,
	BoxGeometry,
	Color,
	CylinderGeometry,
	ExtrudeGeometry,
	Group,
	InstancedMesh,
	type Material,
	Mesh,
	MeshStandardMaterial,
	Object3D,
	Path,
	Shape,
	SphereGeometry,
	TorusGeometry,
	Vector2,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
	GRIMOIRE_BOOK,
	GRIMOIRE_COVER_WIDTH,
	GRIMOIRE_MEDALLION,
	GRIMOIRE_SPINE_BULGE,
} from './grimoire-frame'
import type { GrimoireTextures } from './grimoire-textures'

const W = GRIMOIRE_BOOK.width
const H = GRIMOIRE_BOOK.height
const D = GRIMOIRE_BOOK.depth
const CW = GRIMOIRE_COVER_WIDTH
// Espessura de cada capa.
const T = 0.07
// Borda das capas junto à lombada: é a dobradiça.
const HINGE_X = -W / 2 + GRIMOIRE_SPINE_BULGE
// A lombada é meio cilindro achatado em x: só avança GRIMOIRE_SPINE_BULGE para fora.
const SPINE_SCALE = GRIMOIRE_SPINE_BULGE / (D / 2)
// Altura das tiras, de cima e de baixo.
const STRAP_Y = 0.64
const STRAP_HEIGHT = 0.17
// Medalhão: anel rúnico (toro achatado) e símbolo dentro dele.
const RING_TUBE = 0.07
const RING_RADIUS = GRIMOIRE_MEDALLION.radius - RING_TUBE
// Raio interno do triângulo (e raio do círculo inscrito), na linha de centro do traço.
const SYMBOL_INRADIUS = 0.13
const SYMBOL_STROKE = 0.022

const OFF_WHITE = new Color().setHSL(220 / 360, 0.3, 0.96)
// Estrela de 4 pontas do divisor do site (mesmo polígono do CSS, em frações de 0 a 1 com y para baixo).
const STAR = [
	[0.5, 0],
	[0.61, 0.39],
	[1, 0.5],
	[0.61, 0.61],
	[0.5, 1],
	[0.39, 0.61],
	[0, 0.5],
	[0.39, 0.39],
] as const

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

// Leva a geometria para a pose e deixa só posição, normal e uv sem índice, para todas poderem ser mescladas.
function place(geometry: BufferGeometry, pose: Pose = {}): BufferGeometry {
	dummy.position.set(pose.x ?? 0, pose.y ?? 0, pose.z ?? 0)
	dummy.rotation.set(pose.rx ?? 0, pose.ry ?? 0, pose.rz ?? 0)
	dummy.scale.set(pose.sx ?? 1, pose.sy ?? 1, pose.sz ?? 1)
	dummy.updateMatrix()
	const flat = geometry.index ? geometry.toNonIndexed() : geometry
	for (const name of Object.keys(flat.attributes)) {
		if (!['position', 'normal', 'uv'].includes(name)) flat.deleteAttribute(name)
	}
	flat.clearGroups()
	return flat.applyMatrix4(dummy.matrix)
}

function merge(parts: BufferGeometry[]): BufferGeometry {
	const merged = mergeGeometries(parts)
	if (!merged) throw new Error('mergeGeometries')
	return merged
}

const relief = (depth: number, bevel = 0.005) => ({
	depth,
	bevelEnabled: true,
	bevelThickness: bevel,
	bevelSize: bevel * 0.8,
	bevelSegments: 2,
	curveSegments: 24,
})

function polygon(points: readonly (readonly [number, number])[]): Shape {
	return new Shape(points.map(([x, y]) => new Vector2(x, y)))
}

// Triângulo equilátero de ponta para cima com raio circunscrito `r`, centrado na origem.
function triangle(r: number): [number, number][] {
	return [90, 210, 330].map((deg) => {
		const a = (deg * Math.PI) / 180
		return [Math.cos(a) * r, Math.sin(a) * r]
	})
}

// Anel achatado entre dois raios.
function annulus(outer: number, inner: number): Shape {
	const shape = new Shape().absarc(0, 0, outer, 0, Math.PI * 2, false)
	shape.holes.push(new Path().absarc(0, 0, inner, 0, Math.PI * 2, true))
	return shape
}

// Estrela do site com `size` de largura, centrada em (x, y).
function star(size: number, x: number, y: number): Shape {
	return polygon(STAR.map(([px, py]) => [x + (px - 0.5) * size, y + (0.5 - py) * size]))
}

// Símbolo próprio do medalhão: triângulo de traço, círculo inscrito e, no lugar da linha vertical, uma varinha que
// sobe do meio da base até pouco acima do centro, com a estrela do site na ponta.
function symbolGeometry(): BufferGeometry {
	const half = SYMBOL_STROKE / 2
	const frame = polygon(triangle(2 * (SYMBOL_INRADIUS + half)))
	frame.holes.push(new Path(triangle(2 * (SYMBOL_INRADIUS - half)).map(([x, y]) => new Vector2(x, y))))
	const base = -SYMBOL_INRADIUS
	const tip = 0.035
	const wand = polygon([
		[-0.011, base],
		[0.011, base],
		[0.004, tip],
		[-0.004, tip],
	])
	return merge([
		place(new ExtrudeGeometry(frame, relief(0.012))),
		place(new ExtrudeGeometry(annulus(SYMBOL_INRADIUS + half, SYMBOL_INRADIUS - half), relief(0.012))),
		place(new ExtrudeGeometry(wand, relief(0.016, 0.004))),
		place(new ExtrudeGeometry(star(0.14, 0, tip + 0.035), relief(0.022, 0.005))),
	])
}

// Cantoneira em "L" com chanfro. A quina fica na origem e os braços seguem +x e +y.
function cornerGeometry(): BufferGeometry {
	const arm = 0.24
	const width = 0.075
	const shape = polygon([
		[0, 0],
		[arm, 0],
		[arm, width * 0.6],
		[width, width],
		[width * 0.6, arm],
		[0, arm],
	])
	return new ExtrudeGeometry(shape, relief(0.012, 0.007))
}

// Fivela: moldura retangular arredondada.
function buckleGeometry(): BufferGeometry {
	const rounded = (w: number, h: number, r: number, path: Path) => {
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
	const shape = rounded(0.15, 0.25, 0.04, new Shape()) as Shape
	shape.holes.push(rounded(0.1, 0.19, 0.025, new Path()))
	return new ExtrudeGeometry(shape, relief(0.014, 0.006))
}

// Meia esfera com a cúpula para +z.
const dome = () => new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2)

// Faixa em volta da lombada (meio cilindro aberto, achatado como ela).
function spineBand(y: number, height: number, lift: number): BufferGeometry {
	const r = D / 2 + lift
	return place(new CylinderGeometry(r, r, height, 24, 1, true, Math.PI, Math.PI), {
		x: HINGE_X,
		y,
		sx: (GRIMOIRE_SPINE_BULGE + lift) / r,
	})
}

// Nervura da lombada: meio toro achatado como ela.
function spineRib(y: number): BufferGeometry {
	const rib = new TorusGeometry(D / 2, 0.022, 6, 24, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2)
	return place(rib, { x: HINGE_X, y, sx: SPINE_SCALE })
}

// Corte das páginas: u acompanha a espessura do miolo, então as listras da textura ficam paralelas às capas.
function pagesGeometry(): BufferGeometry {
	const width = CW - 0.035
	const depth = D - 2 * T
	const pages = new BoxGeometry(width, H - 0.08, depth)
	const position = pages.getAttribute('position')
	const uv = pages.getAttribute('uv')
	for (let i = 0; i < position.count; i++) {
		uv.setXY(i, (position.getZ(i) + depth / 2) / depth, (position.getX(i) + position.getY(i) + 2) / 4)
	}
	return place(pages, { x: HINGE_X + width / 2 })
}

type Materials = Record<'coverLeather' | 'leather' | 'pages' | 'metal' | 'runes' | 'crimson', Material>

function createMaterials(textures: GrimoireTextures): Materials {
	const metal = { color: OFF_WHITE, metalness: 1, roughness: 0.35 }
	return {
		coverLeather: new MeshStandardMaterial({
			map: textures.cover,
			normalMap: textures.coverNormal,
			roughness: 0.75,
		}),
		leather: new MeshStandardMaterial({
			map: textures.leather,
			normalMap: textures.leatherNormal,
			roughness: 0.75,
		}),
		pages: new MeshStandardMaterial({ map: textures.pages, roughness: 0.9 }),
		metal: new MeshStandardMaterial(metal),
		runes: new MeshStandardMaterial({ ...metal, map: textures.runes }),
		crimson: new MeshStandardMaterial({
			color: '#4a0613',
			roughness: 0.6,
			emissive: '#ff003c',
			emissiveIntensity: 0.1,
		}),
	}
}

// Capa da frente, em coordenadas do Group da dobradiça: x a partir da lombada, z = 0 no meio da espessura.
function buildCover(materials: Materials): Group {
	const cover = new Group()
	cover.position.set(HINGE_X, 0, D / 2 - T / 2)
	const front = T / 2
	const medallion = { x: CW / 2, y: GRIMOIRE_MEDALLION.y }

	cover.add(
		new Mesh(place(new RoundedBoxGeometry(CW, H, T, 2, 0.025), { x: CW / 2 }), materials.coverLeather),
	)

	const corners = [
		{ x: 0.02, y: -H / 2 + 0.02, rz: 0 },
		{ x: CW - 0.02, y: -H / 2 + 0.02, rz: Math.PI / 2 },
		{ x: CW - 0.02, y: H / 2 - 0.02, rz: Math.PI },
		{ x: 0.02, y: H / 2 - 0.02, rz: -Math.PI / 2 },
	]
	// Argolas na borda da frente, onde as tiras da direita se prendem.
	const rings = [STRAP_Y, -STRAP_Y].map((y) =>
		place(new TorusGeometry(0.085, 0.014, 8, 20, Math.PI), { x: CW + 0.025, y, rz: -Math.PI / 2 }),
	)
	cover.add(
		new Mesh(
			merge([
				...corners.map((pose) => place(cornerGeometry(), { ...pose, z: front })),
				place(symbolGeometry(), { ...medallion, z: front }),
				...rings,
			]),
			materials.metal,
		),
	)

	cover.add(
		new Mesh(
			place(new TorusGeometry(RING_RADIUS, RING_TUBE, 12, 96), { ...medallion, z: front + 0.01, sz: 0.45 }),
			materials.runes,
		),
	)

	const strap = (length: number) => new RoundedBoxGeometry(length, STRAP_HEIGHT, 0.025, 1, 0.008)
	const straps = [STRAP_Y, -STRAP_Y].flatMap((y) => [
		// Esquerda: vem da lombada e passa por um passador.
		place(strap(0.44), { x: 0.22, y, z: front + 0.0125 }),
		place(new RoundedBoxGeometry(0.05, STRAP_HEIGHT + 0.04, 0.04, 1, 0.01), { x: 0.34, y, z: front + 0.02 }),
		// Direita: aba presa à argola da borda da frente.
		place(strap(0.36), { x: CW - 0.16, y, z: front + 0.0125 }),
		place(new RoundedBoxGeometry(0.03, STRAP_HEIGHT - 0.02, T + 0.05, 1, 0.01), { x: CW + 0.005, y }),
	])
	cover.add(new Mesh(merge(straps), materials.crimson))

	cover.add(buildRivets(materials.metal, front))
	return cover
}

// Rebites da capa num InstancedMesh: borda da moldura, cravos das tiras e um em cada cantoneira.
function buildRivets(material: Material, front: number): InstancedMesh {
	const rivets: [number, number, number, number][] = []
	const inset = 0.11
	for (let i = 0; i <= 4; i++) {
		const x = inset + 0.05 + ((CW - 2 * inset - 0.1) * i) / 4
		rivets.push([x, H / 2 - inset, front, 0.014], [x, -H / 2 + inset, front, 0.014])
	}
	for (let i = 1; i <= 5; i++) {
		const y = -H / 2 + inset + ((H - 2 * inset) * i) / 6
		if (Math.abs(Math.abs(y) - STRAP_Y) < 0.12) continue
		rivets.push([inset, y, front, 0.014], [CW - inset, y, front, 0.014])
	}
	for (const [x, y] of [
		[0.07, -H / 2 + 0.07],
		[CW - 0.07, -H / 2 + 0.07],
		[CW - 0.07, H / 2 - 0.07],
		[0.07, H / 2 - 0.07],
	]) {
		rivets.push([x, y, front + 0.018, 0.016])
	}
	const strapFront = front + 0.025
	rivets.push(
		[0.16, STRAP_Y, strapFront, 0.042],
		[0.16, -STRAP_Y, strapFront, 0.042],
		[CW - 0.17, STRAP_Y, strapFront, 0.04],
		[CW - 0.25, -STRAP_Y, strapFront, 0.038],
		[CW - 0.11, -STRAP_Y, strapFront, 0.038],
	)
	// Quatro cravos pequenos dentro do medalhão, entre o anel e o símbolo.
	for (const angle of [45, 135, 225, 315]) {
		const a = (angle * Math.PI) / 180
		rivets.push([CW / 2 + Math.cos(a) * 0.24, GRIMOIRE_MEDALLION.y + Math.sin(a) * 0.24, front, 0.012])
	}

	const mesh = new InstancedMesh(dome(), material, rivets.length)
	rivets.forEach(([x, y, z, r], i) => {
		dummy.position.set(x, y, z)
		dummy.rotation.set(0, 0, 0)
		dummy.scale.set(r, r, r * 0.75)
		dummy.updateMatrix()
		mesh.setMatrixAt(i, dummy.matrix)
	})
	return mesh
}

// Corpo: contracapa, lombada com nervuras, miolo, fivelas e a parte das tiras que dá a volta na lombada.
function buildBody(materials: Materials): Group {
	const body = new Group()
	const backZ = -D / 2 + T / 2

	body.add(
		new Mesh(
			merge([
				place(new RoundedBoxGeometry(CW, H, T, 2, 0.025), { x: HINGE_X + CW / 2, z: backZ }),
				place(new CylinderGeometry(D / 2, D / 2, H - 0.01, 24, 1, false, Math.PI, Math.PI), {
					x: HINGE_X,
					sx: SPINE_SCALE,
				}),
				...[0.9, 0.42, -0.42, -0.9].map(spineRib),
			]),
			materials.leather,
		),
	)
	body.add(new Mesh(pagesGeometry(), materials.pages))

	const spineX = -W / 2
	const studs = [0.2, -0.2, 0.8, -0.8].map((y) =>
		place(dome(), { x: spineX - 0.004, y, sx: 0.028, sy: 0.028, sz: 0.022, ry: -Math.PI / 2 }),
	)
	body.add(
		new Mesh(
			merge([
				...[STRAP_Y, -STRAP_Y].map((y) => place(buckleGeometry(), { x: spineX - 0.01, y, ry: -Math.PI / 2 })),
				...studs,
				place(new ExtrudeGeometry(star(0.09, 0, 0), relief(0.012, 0.004)), {
					x: spineX - 0.012,
					ry: -Math.PI / 2,
				}),
			]),
			materials.metal,
		),
	)

	const oval = new Shape().absellipse(0, 0, 0.1, 0.3, 0, Math.PI * 2, false, 0)
	body.add(
		new Mesh(
			merge([
				...[STRAP_Y, -STRAP_Y].map((y) => spineBand(y, STRAP_HEIGHT, 0.012)),
				...[STRAP_Y, -STRAP_Y].map((y) =>
					place(new RoundedBoxGeometry(0.44, STRAP_HEIGHT, 0.025, 1, 0.008), {
						x: HINGE_X + 0.22,
						y,
						z: -D / 2 - 0.0125,
					}),
				),
				place(new ExtrudeGeometry(oval, relief(0.012, 0.006)), { x: spineX - 0.002, ry: -Math.PI / 2 }),
			]),
			materials.crimson,
		),
	)
	return body
}

export type GrimoireModel = {
	root: Group
	// Capa da frente, com o pivô na dobradiça (gira em y para abrir).
	cover: Group
}

export function buildGrimoire(textures: GrimoireTextures): GrimoireModel {
	const materials = createMaterials(textures)
	const root = new Group()
	const cover = buildCover(materials)
	root.add(buildBody(materials), cover)
	return { root, cover }
}
