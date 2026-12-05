// Texturas do grimório desenhadas em OffscreenCanvas 2D, dentro do worker: nada de imagem para baixar e nada de
// trabalho na thread principal. A cor sai de um canvas; o relevo (normal map) sai de um mapa de altura em tons de
// cinza, desenhado junto, pelo operador de Sobel.
import {
	CanvasTexture,
	DataTexture,
	LinearFilter,
	LinearMipmapLinearFilter,
	RepeatWrapping,
	SRGBColorSpace,
	type Texture,
} from 'three'
import { GRIMOIRE_BOOK, GRIMOIRE_COVER_WIDTH, GRIMOIRE_MEDALLION } from './grimoire-frame'

const CRIMSON = '#ff003c'
const LEATHER = 'rgb(16 6 9)'
// Altura neutra do couro: acima dela é relevo, abaixo é sulco.
const FLAT = 128

type Paint = (ctx: OffscreenCanvasRenderingContext2D) => void

// Gerador pseudoaleatório com semente: o livro sai igual em toda visita (e igual ao pôster).
function seeded(seed: number): () => number {
	let state = seed >>> 0
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0
		return state / 4294967296
	}
}

function canvas2d(width: number, height = width): [OffscreenCanvas, OffscreenCanvasRenderingContext2D] {
	const canvas = new OffscreenCanvas(width, height)
	const ctx = canvas.getContext('2d')
	if (!ctx) throw new Error('2d context')
	return [canvas, ctx]
}

function colorTexture(canvas: OffscreenCanvas): Texture {
	const texture = new CanvasTexture(canvas)
	texture.colorSpace = SRGBColorSpace
	texture.anisotropy = 4
	return texture
}

// Normal map a partir da altura (canal vermelho). A linha 0 do canvas é o topo, mas a da textura é a base: as linhas
// são gravadas de baixo para cima, e "para cima" na textura é a linha anterior do canvas.
function normalFromHeight(
	height: OffscreenCanvasRenderingContext2D,
	width: number,
	rows: number,
	strength: number,
): Texture {
	const src = height.getImageData(0, 0, width, rows).data
	const out = new Uint8Array(width * rows * 4)
	const h = (x: number, y: number) => src[(((y + rows) % rows) * width + ((x + width) % width)) * 4] / 255
	for (let y = 0; y < rows; y++) {
		const row = (rows - 1 - y) * width
		for (let x = 0; x < width; x++) {
			const dx =
				h(x + 1, y - 1) +
				2 * h(x + 1, y) +
				h(x + 1, y + 1) -
				h(x - 1, y - 1) -
				2 * h(x - 1, y) -
				h(x - 1, y + 1)
			const dy =
				h(x - 1, y - 1) +
				2 * h(x, y - 1) +
				h(x + 1, y - 1) -
				h(x - 1, y + 1) -
				2 * h(x, y + 1) -
				h(x + 1, y + 1)
			const nx = -dx * strength
			const ny = -dy * strength
			const length = Math.hypot(nx, ny, 1)
			const i = (row + x) * 4
			out[i] = (nx / length) * 127.5 + 127.5
			out[i + 1] = (ny / length) * 127.5 + 127.5
			out[i + 2] = (1 / length) * 127.5 + 127.5
			out[i + 3] = 255
		}
	}
	const texture = new DataTexture(out, width, rows)
	texture.minFilter = LinearMipmapLinearFilter
	texture.magFilter = LinearFilter
	texture.generateMipmaps = true
	texture.anisotropy = 4
	texture.needsUpdate = true
	return texture
}

// Couro quase preto: manchas crimson apagadas e veios finos. Pinta a cor e o grão do relevo.
function paintLeather(
	color: OffscreenCanvasRenderingContext2D,
	height: OffscreenCanvasRenderingContext2D,
	size: number,
) {
	const random = seeded(7)
	color.fillStyle = LEATHER
	color.fillRect(0, 0, size, size)
	height.fillStyle = `rgb(${FLAT} ${FLAT} ${FLAT})`
	height.fillRect(0, 0, size, size)

	for (let i = 0; i < 14; i++) {
		const x = random() * size
		const y = random() * size
		const r = size * (0.08 + random() * 0.22)
		const glow = color.createRadialGradient(x, y, 0, x, y, r)
		glow.addColorStop(0, `rgb(120 0 28 / ${0.1 + random() * 0.14})`)
		glow.addColorStop(1, 'rgb(120 0 28 / 0)')
		color.fillStyle = glow
		color.fillRect(0, 0, size, size)
	}

	color.lineCap = 'round'
	for (let i = 0; i < 26; i++) {
		let x = random() * size
		let y = random() * size
		color.strokeStyle = `rgb(255 0 60 / ${0.05 + random() * 0.1})`
		color.lineWidth = size * (0.001 + random() * 0.002)
		color.beginPath()
		color.moveTo(x, y)
		for (let k = 0; k < 4; k++) {
			const nx = x + (random() - 0.5) * size * 0.25
			const ny = y + (random() - 0.5) * size * 0.25
			color.quadraticCurveTo(x + (random() - 0.5) * size * 0.2, y + (random() - 0.5) * size * 0.2, nx, ny)
			x = nx
			y = ny
		}
		color.stroke()
	}

	// Grão do couro: pontos claros e escuros no mapa de altura.
	const grains = size * size * 0.02
	for (let i = 0; i < grains; i++) {
		const v = FLAT + (random() - 0.5) * 50
		height.fillStyle = `rgb(${v} ${v} ${v})`
		height.fillRect(random() * size, random() * size, size / 512, size / 512)
	}
}

// Traça o mesmo caminho na cor (linha crimson) e na altura (sulco gravado).
function engrave(
	color: OffscreenCanvasRenderingContext2D,
	height: OffscreenCanvasRenderingContext2D,
	lineWidth: number,
	draw: Paint,
	alpha = 0.55,
): void {
	color.save()
	color.strokeStyle = `rgb(255 0 60 / ${alpha})`
	color.lineWidth = lineWidth * 0.45
	draw(color)
	color.restore()
	height.save()
	height.strokeStyle = 'rgb(60 60 60)'
	height.lineWidth = lineWidth
	draw(height)
	height.restore()
}

// Capa: moldura dupla gravada, arcos góticos acima e abaixo do medalhão e o encaixe rebaixado do medalhão. O canvas
// tem a proporção da capa (w × h), então um círculo aqui é um círculo no livro.
function paintCover(
	color: OffscreenCanvasRenderingContext2D,
	height: OffscreenCanvasRenderingContext2D,
	w: number,
	h: number,
) {
	paintLeather(color, height, Math.max(w, h))
	const line = h * 0.007
	color.lineJoin = 'round'
	height.lineJoin = 'round'
	const frameRect = (inset: number) => [h * inset, h * inset, w - 2 * h * inset, h - 2 * h * inset] as const

	// Faixa de borda em relevo, entre as duas molduras.
	height.fillStyle = 'rgb(170 170 170)'
	height.fillRect(...frameRect(0.035))
	height.fillStyle = `rgb(${FLAT} ${FLAT} ${FLAT})`
	height.fillRect(...frameRect(0.075))

	const frame = (inset: number) => (ctx: OffscreenCanvasRenderingContext2D) => {
		ctx.beginPath()
		ctx.rect(...frameRect(inset))
		ctx.stroke()
	}
	engrave(color, height, line, frame(0.035), 0.35)
	engrave(color, height, line, frame(0.075), 0.6)
	engrave(color, height, line * 0.6, frame(0.1), 0.4)

	// Medalhão, em pixels do canvas (origem no canto de cima à esquerda).
	const cx = w / 2
	const cy = h * (0.5 - GRIMOIRE_MEDALLION.y / GRIMOIRE_BOOK.height)
	const r = (GRIMOIRE_MEDALLION.radius / GRIMOIRE_BOOK.height) * h

	const arches = (ctx: OffscreenCanvasRenderingContext2D) => {
		for (const dir of [-1, 1]) {
			const tip = cy + dir * r * 1.55
			const base = cy + dir * r * 0.9
			ctx.beginPath()
			ctx.moveTo(cx - r * 0.95, base)
			ctx.quadraticCurveTo(cx - r * 0.5, tip, cx, tip + dir * h * 0.015)
			ctx.quadraticCurveTo(cx + r * 0.5, tip, cx + r * 0.95, base)
			ctx.moveTo(cx - r * 0.42, cy + dir * r * 1.1)
			ctx.lineTo(cx, cy + dir * r * 1.42)
			ctx.lineTo(cx + r * 0.42, cy + dir * r * 1.1)
			// Gavinhas para os cantos.
			for (const side of [-1, 1]) {
				ctx.moveTo(cx + side * r * 1.02, cy + dir * r * 0.5)
				ctx.quadraticCurveTo(
					cx + side * r * 1.4,
					cy + dir * r * 0.95,
					cx + side * w * 0.33,
					cy + dir * r * 1.7,
				)
			}
			ctx.stroke()
		}
	}
	engrave(color, height, line * 0.9, arches, 0.65)

	// Gota crimson sob o medalhão, como a pedra da referência.
	color.fillStyle = CRIMSON
	color.beginPath()
	color.moveTo(cx, cy + r * 1.48)
	color.lineTo(cx + h * 0.01, cy + r * 1.6)
	color.lineTo(cx, cy + r * 1.76)
	color.lineTo(cx - h * 0.01, cy + r * 1.6)
	color.fill()

	// Encaixe do medalhão: disco escuro e rebaixado, com a borda chanfrada.
	const disc = color.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.06)
	disc.addColorStop(0, 'rgb(24 8 12)')
	disc.addColorStop(0.85, 'rgb(10 3 5)')
	disc.addColorStop(1, 'rgb(40 4 12)')
	color.fillStyle = disc
	color.beginPath()
	color.arc(cx, cy, r * 1.06, 0, Math.PI * 2)
	color.fill()
	const recess = height.createRadialGradient(cx, cy, r * 0.94, cx, cy, r * 1.08)
	recess.addColorStop(0, 'rgb(80 80 80)')
	recess.addColorStop(1, `rgb(${FLAT} ${FLAT} ${FLAT})`)
	height.fillStyle = recess
	height.beginPath()
	height.arc(cx, cy, r * 1.08, 0, Math.PI * 2)
	height.fill()
}

export type GrimoireTextures = {
	cover: Texture
	coverNormal: Texture
	leather: Texture
	leatherNormal: Texture
	pages: Texture
	runes: Texture
}

// Anel do medalhão: glifos de traço gravados em volta do toro (u percorre o anel, v percorre o tubo; a frente do
// tubo fica em v = 0,25, que no canvas é a linha a 75% da altura).
function paintRunes(width: number): Texture {
	const height = width / 8
	const [canvas, ctx] = canvas2d(width, height)
	const random = seeded(23)
	ctx.fillStyle = '#fff'
	ctx.fillRect(0, 0, width, height)
	const count = 28
	const cell = width / count
	const top = height * 0.62
	const bottom = height * 0.88
	ctx.strokeStyle = 'rgb(70 72 82)'
	ctx.lineWidth = cell * 0.07
	ctx.lineCap = 'round'
	for (let i = 0; i < count; i++) {
		const left = i * cell + cell * 0.3
		const right = (i + 1) * cell - cell * 0.3
		const mid = (left + right) / 2
		ctx.beginPath()
		ctx.moveTo(mid, top)
		ctx.lineTo(mid, bottom)
		// Dois ou três traços por glifo, escolhidos entre diagonais e ganchos.
		const strokes = 2 + Math.floor(random() * 2)
		for (let k = 0; k < strokes; k++) {
			const y = top + (bottom - top) * (0.15 + random() * 0.6)
			const side = random() < 0.5 ? left : right
			ctx.moveTo(mid, y)
			ctx.lineTo(side, y + (random() - 0.5) * (bottom - top) * 0.5)
		}
		ctx.stroke()
		// Ponto entre os glifos.
		ctx.fillStyle = 'rgb(70 72 82)'
		ctx.beginPath()
		ctx.arc((i + 1) * cell, (top + bottom) / 2, cell * 0.05, 0, Math.PI * 2)
		ctx.fill()
	}
	const texture = colorTexture(canvas)
	texture.wrapS = RepeatWrapping
	return texture
}

// Corte das páginas: listras finas paralelas às capas (u acompanha a espessura do miolo).
function paintPages(): Texture {
	const [canvas, ctx] = canvas2d(256, 16)
	const random = seeded(5)
	for (let x = 0; x < 256; x++) {
		const shade = 205 + random() * 30
		ctx.fillStyle = `rgb(${shade} ${shade * 0.95} ${shade * 0.86})`
		ctx.fillRect(x, 0, 1, 16)
	}
	return colorTexture(canvas)
}

// `size`: altura da textura da capa (1024 no desktop, 512 no celular); a largura segue a proporção da capa.
export function createGrimoireTextures(size: number): GrimoireTextures {
	const coverWidth = Math.round((size * GRIMOIRE_COVER_WIDTH) / GRIMOIRE_BOOK.height)
	const [coverCanvas, coverColor] = canvas2d(coverWidth, size)
	const [, coverHeight] = canvas2d(coverWidth, size)
	paintCover(coverColor, coverHeight, coverWidth, size)

	const leatherSize = size / 2
	const [leatherCanvas, leatherColor] = canvas2d(leatherSize)
	const [, leatherHeight] = canvas2d(leatherSize)
	paintLeather(leatherColor, leatherHeight, leatherSize)

	return {
		cover: colorTexture(coverCanvas),
		coverNormal: normalFromHeight(coverHeight, coverWidth, size, 1.2),
		leather: colorTexture(leatherCanvas),
		leatherNormal: normalFromHeight(leatherHeight, leatherSize, leatherSize, 1.2),
		pages: paintPages(),
		runes: paintRunes(size),
	}
}
