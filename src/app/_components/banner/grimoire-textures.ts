// Texturas do grimório desenhadas em OffscreenCanvas 2D, dentro do worker: nada de imagem para baixar e nada de
// trabalho na thread principal. Estilo "pintado à mão" da referência: couro vermelho gasto, fundos vinho, arestas
// avermelhadas. A cor sai de um canvas; o detalhe fino (grão, gavinhas, costuras, gravações) sai de um mapa de altura
// em tons de cinza, convertido em normal map pelo operador de Sobel. O relevo grande é geometria.
import {
	CanvasTexture,
	DataTexture,
	LinearFilter,
	LinearMipmapLinearFilter,
	RepeatWrapping,
	SRGBColorSpace,
	type Texture,
} from 'three'
import {
	ARROWS,
	arrowOutline,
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
	TENDRILS,
} from './grimoire-cover'
import { PAGE, type SpreadCell } from './grimoire-pages'

const PALETTE = {
	track: 'rgb(58 16 20)',
	rim: 'rgb(66 18 22)',
	panel: 'rgb(166 18 32)',
	ridge: 'rgb(60 16 20)',
	glint: 'rgb(180 40 46)',
	disc: 'rgb(40 13 16)',
	body: 'rgb(62 17 21)',
	bodyGlint: 'rgb(150 30 40)',
	strap: 'rgb(132 15 28)',
	strapEdge: 'rgb(172 44 48)',
}
// Altura neutra: acima dela é relevo, abaixo é sulco.
const FLAT = 128

type Ctx = OffscreenCanvasRenderingContext2D

// Gerador com semente: o livro sai igual em toda visita (e igual ao pôster).
function seeded(seed: number): () => number {
	let state = seed >>> 0
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0
		return state / 4294967296
	}
}

// `readback`: o canvas é lido de volta (mapa de altura), então o navegador o mantém na CPU.
function canvas2d(width: number, height: number, readback = false): [OffscreenCanvas, Ctx] {
	const canvas = new OffscreenCanvas(width, height)
	const ctx = canvas.getContext('2d', { willReadFrequently: readback })
	if (!ctx) throw new Error('2d context')
	return [canvas, ctx]
}

// Pinta `paint` numa camada à parte e a aplica borrada de uma vez. Com o filtro no próprio contexto, o canvas (na CPU,
// por causa da leitura de volta) borra o quadro inteiro a cada traço: eram dezenas de passes e quase 3 s de trabalho
// antes do primeiro quadro do livro.
function blurLayer(target: Ctx, radius: number, paint: (layer: Ctx) => void): void {
	const [layer, layerCtx] = canvas2d(target.canvas.width, target.canvas.height)
	paint(layerCtx)
	target.save()
	target.filter = `blur(${radius}px)`
	target.drawImage(layer, 0, 0)
	target.restore()
}

const alpha = (rgb: string, a: number) => rgb.replace(')', ` / ${a})`)

function colorTexture(canvas: OffscreenCanvas): Texture {
	const texture = new CanvasTexture(canvas)
	texture.colorSpace = SRGBColorSpace
	texture.anisotropy = 4
	return texture
}

// Normal map da altura (canal vermelho). A linha 0 do canvas é o topo, a da textura é a base: as linhas são gravadas
// de baixo para cima.
function normalFromHeight(height: Ctx, width: number, rows: number, strength: number): Texture {
	const src = height.getImageData(0, 0, width, rows).data
	const out = new Uint8Array(width * rows * 4)
	const h = (x: number, y: number) =>
		src[(Math.min(Math.max(y, 0), rows - 1) * width + Math.min(Math.max(x, 0), width - 1)) * 4] / 255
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

// Ruído de valor suave numa grade de `cell` px, de 0 a 1.
function valueNoise(width: number, rows: number, cell: number, random: () => number) {
	const gw = Math.ceil(width / cell) + 2
	const grid = Float32Array.from({ length: gw * (Math.ceil(rows / cell) + 2) }, () => random())
	const g = (x: number, y: number) => grid[y * gw + x]
	return (x: number, y: number) => {
		const fx = x / cell
		const fy = y / cell
		const x0 = Math.floor(fx)
		const y0 = Math.floor(fy)
		const tx = fx - x0
		const ty = fy - y0
		return (
			(g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx) * (1 - ty) +
			(g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx) * ty
		)
	}
}

// Grão do couro no mapa de altura: poros largos (`cell` px) com uma oitava fina por cima, macio, sem cintilar. O
// valor absoluto do ruído vira "seixos" separados por vincos, como couro curtido.
function grain(height: Ctx, width: number, rows: number, seed: number, cell: number, amount: number): void {
	const random = seeded(seed)
	const image = height.getImageData(0, 0, width, rows)
	const coarse = valueNoise(width, rows, cell, random)
	const fine = valueNoise(width, rows, Math.max(cell / 2.6, 1.5), random)
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < width; x++) {
			const pebble = 1 - Math.abs(coarse(x, y) - 0.5) * 2
			const v = pebble * 0.7 + fine(x, y) * 0.3
			const i = (y * width + x) * 4
			const value = image.data[i] + (v - 0.55) * amount
			image.data[i] = image.data[i + 1] = image.data[i + 2] = value
		}
	height.putImageData(image, 0, 0)
}

// Desgaste que segue a curvatura do mapa de altura: onde a altura passa da média da vizinhança (aresta, topo de
// relevo) o couro clareia para `glint` e perde o verniz (fica fosco); onde fica abaixo (sulco, pé do relevo)
// escurece e fica fosco, como sujeira e sombra de contato. `roughness` é um canvas em tons de cinza.
function curvatureWear(
	color: Ctx,
	roughness: Ctx,
	height: Ctx,
	width: number,
	rows: number,
	radius: number,
	glint: [number, number, number],
): void {
	const [, blurred] = canvas2d(width, rows, true)
	blurred.filter = `blur(${radius}px)`
	blurred.drawImage(height.canvas, 0, 0)
	const h = height.getImageData(0, 0, width, rows).data
	const b = blurred.getImageData(0, 0, width, rows).data
	const c = color.getImageData(0, 0, width, rows)
	const r = roughness.getImageData(0, 0, width, rows)
	for (let i = 0; i < h.length; i += 4) {
		// Zona morta: o grão fino só mexe de leve; a borda dos relevos, bem.
		const d = (h[i] - b[i]) / 255
		if (d > 0) {
			const t = Math.min(Math.max(d - 0.02, 0) * 5, 0.7)
			for (let k = 0; k < 3; k++) c.data[i + k] += (glint[k] - c.data[i + k]) * t
			r.data[i] = r.data[i + 1] = r.data[i + 2] = r.data[i] + (230 - r.data[i]) * t
		} else {
			const t = Math.min(Math.max(-d - 0.02, 0) * 4, 0.55)
			for (let k = 0; k < 3; k++) c.data[i + k] *= 1 - t
			r.data[i] = r.data[i + 1] = r.data[i + 2] = r.data[i] + (255 - r.data[i]) * t
		}
	}
	color.putImageData(c, 0, 0)
	roughness.putImageData(r, 0, 0)
}

const rgb = (color: string) => (color.match(/\d+/g) ?? []).slice(0, 3).map(Number) as [number, number, number]

function grayTexture(canvas: OffscreenCanvas): Texture {
	const texture = new CanvasTexture(canvas)
	texture.anisotropy = 4
	return texture
}

// Manchas e riscos de desgaste, claros e escuros, em baixa opacidade.
function grunge(ctx: Ctx, width: number, rows: number, light: string, seed: number, count: number): void {
	const random = seeded(seed)
	const size = Math.max(width, rows)
	for (let i = 0; i < count; i++) {
		const x = random() * width
		const y = random() * rows
		const r = (0.02 + random() * 0.07) * size
		const spot = ctx.createRadialGradient(x, y, 0, x, y, r)
		spot.addColorStop(0, random() < 0.5 ? 'rgb(20 4 6 / 0.3)' : alpha(light, 0.14))
		spot.addColorStop(1, 'rgb(0 0 0 / 0)')
		ctx.fillStyle = spot
		// Fora do raio o degradê é transparente: pintar só o quadrado dele dá o mesmo resultado, bem mais barato.
		ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
	}
	ctx.lineCap = 'round'
	ctx.lineWidth = Math.max(1, size * 0.0015)
	for (let i = 0; i < count; i++) {
		const x = random() * width
		const y = random() * rows
		const a = random() * Math.PI
		const l = (0.01 + random() * 0.04) * size
		ctx.strokeStyle = random() < 0.5 ? 'rgb(15 3 5 / 0.3)' : alpha(light, 0.3)
		ctx.beginPath()
		ctx.moveTo(x, y)
		ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
		ctx.stroke()
	}
}

type Painted = { color: Texture; normal: Texture; roughness: Texture }

// Desgaste largo pintado à mão, como na referência: manchas amplas de vermelho claro no miolo de cada área do painel
// e ao longo das arestas internas, onde a mão mais esfrega.
function broadWear(ctx: Ctx, width: number, rows: number, k: number): void {
	const X = (x: number) => (x + COVER.width / 2) * k
	const Y = (y: number) => (COVER.height / 2 - y) * k
	const spots: [number, number, number][] = [
		[-0.38, 0.6, 0.2],
		[0.38, 0.6, 0.2],
		[-0.38, -0.6, 0.2],
		[0.38, -0.6, 0.2],
		[-0.44, 0.05, 0.16],
		[0.44, 0.05, 0.16],
		[0, 0.74, 0.14],
		[0, -0.7, 0.14],
	]
	ctx.save()
	for (const [x, y, r] of spots) {
		const spot = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * k)
		spot.addColorStop(0, 'rgb(225 52 62 / 0.45)')
		spot.addColorStop(1, 'rgb(225 52 62 / 0)')
		ctx.fillStyle = spot
		ctx.fillRect(X(x) - r * k, Y(y) - r * k, 2 * r * k, 2 * r * k)
	}
	ctx.filter = `blur(${rows * 0.012}px)`
	ctx.strokeStyle = 'rgb(220 50 60 / 0.3)'
	ctx.lineWidth = 0.035 * k
	const d = (COVER.inner + 0.03) * k
	ctx.strokeRect(d, d, width - 2 * d, rows - 2 * d)
	ctx.restore()
}

// Capa com projeção plana (u = x / largura, v = y / altura): o relevo em geometria pega as cores pintadas sob ele.
function paintCover(rows: number): Painted {
	const width = Math.round((rows * COVER.width) / COVER.height)
	const [canvas, ctx] = canvas2d(width, rows, true)
	const [roughCanvas, rough] = canvas2d(width, rows, true)
	const [, height] = canvas2d(width, rows, true)
	const k = rows / COVER.height
	const X = (x: number) => (x + COVER.width / 2) * k
	const Y = (y: number) => (COVER.height / 2 - y) * k
	const inset = (d: number) => [d * k, d * k, width - 2 * d * k, rows - 2 * d * k] as const
	const path = (c: Ctx, points: readonly Point[], close = false) => {
		c.beginPath()
		points.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))))
		if (close) c.closePath()
	}
	const circle = (c: Ctx, r: number, y: number = MEDALLION.y, x = 0) => {
		c.beginPath()
		c.arc(X(x), Y(y), r * k, 0, Math.PI * 2)
	}
	const shapes = [...RIDGES.map(ridgeOutline), ...ARROWS.map(arrowOutline), ...LEAVES.map(leafOutline)]
	// Contorno de tudo que é relevo, para a sombra de contato (cor) e o sulco (altura).
	const outlineRelief = (c: Ctx, scale: number) => {
		c.lineJoin = 'round'
		for (const shape of shapes) {
			path(c, shape, true)
			c.lineWidth = 0.05 * k * scale
			c.stroke()
		}
		c.lineWidth = 0.1 * k * scale
		c.strokeRect(...inset(COVER.inner))
		c.strokeRect(...inset(COVER.rim))
		circle(c, MEDALLION.surround[1] + 0.02)
		c.stroke()
		for (const [x, y] of KNOBS) {
			circle(c, 0.034, y, x)
			c.stroke()
		}
	}

	// Fundo: aro e faixa em vinho, painel em vermelho.
	ctx.fillStyle = PALETTE.rim
	ctx.fillRect(0, 0, width, rows)
	ctx.fillStyle = PALETTE.track
	ctx.fillRect(...inset(COVER.rim))
	ctx.fillStyle = PALETTE.panel
	ctx.fillRect(...inset(COVER.inner))

	// AO falso em duas escalas: uma penumbra larga e uma sombra de contato curta e forte no pé de cada relevo.
	blurLayer(ctx, rows * 0.016, (layer) => {
		layer.strokeStyle = 'rgb(40 6 10 / 0.3)'
		outlineRelief(layer, 1)
	})
	blurLayer(ctx, rows * 0.004, (layer) => {
		layer.strokeStyle = 'rgb(30 4 8 / 0.7)'
		outlineRelief(layer, 0.45)
	})

	broadWear(ctx, width, rows, k)
	grunge(ctx, width, rows, PALETTE.glint, 11, 30)

	// Gavinhas finas: vinho na cor, sulco no relevo.
	ctx.lineCap = 'round'
	ctx.strokeStyle = alpha(PALETTE.ridge, 0.85)
	ctx.lineWidth = 0.008 * k
	for (const t of TENDRILS) {
		path(ctx, t)
		ctx.stroke()
	}

	// Topo dos relevos: vinho com uma linha de desgaste avermelhada.
	for (const shape of shapes) {
		ctx.fillStyle = PALETTE.ridge
		path(ctx, shape, true)
		ctx.fill()
		ctx.strokeStyle = alpha(PALETTE.glint, 0.55)
		ctx.lineWidth = 0.004 * k
		ctx.stroke()
	}
	ctx.strokeStyle = PALETTE.ridge
	ctx.lineWidth = (COVER.inner - COVER.track) * k
	ctx.strokeRect(...inset((COVER.inner + COVER.track) / 2))
	for (const [x, y] of KNOBS) {
		circle(ctx, 0.03, y, x)
		ctx.fillStyle = PALETTE.ridge
		ctx.fill()
	}

	// Medalhão: aro de couro e disco escuro.
	circle(ctx, MEDALLION.surround[1])
	ctx.fillStyle = PALETTE.ridge
	ctx.fill()
	const disc = ctx.createRadialGradient(
		X(0),
		Y(MEDALLION.y),
		0,
		X(0),
		Y(MEDALLION.y),
		MEDALLION.surround[0] * k,
	)
	disc.addColorStop(0, 'rgb(58 18 22)')
	disc.addColorStop(1, PALETTE.disc)
	ctx.fillStyle = disc
	circle(ctx, MEDALLION.surround[0])
	ctx.fill()

	// Gema crimson: brilho no alto, fundo escuro embaixo (a geometria levanta o losango).
	const gem = ctx.createLinearGradient(0, Y(GEM_Y + 0.075), 0, Y(GEM_Y - 0.075))
	gem.addColorStop(0, 'rgb(255 70 100)')
	gem.addColorStop(0.5, 'rgb(255 0 60)')
	gem.addColorStop(1, 'rgb(120 0 24)')
	ctx.fillStyle = gem
	path(
		ctx,
		GEM.map(([x, y]): Point => [x, y + GEM_Y]),
		true,
	)
	ctx.fill()

	// Desgaste nas arestas do aro externo e da faixa interna.
	ctx.strokeStyle = alpha(PALETTE.glint, 0.55)
	ctx.lineWidth = rows * 0.004
	ctx.strokeRect(...inset(0.008))
	ctx.strokeStyle = alpha(PALETTE.glint, 0.5)
	ctx.lineWidth = rows * 0.003
	ctx.strokeRect(...inset(COVER.rim - 0.006))
	ctx.strokeRect(...inset(COVER.track + 0.004))
	ctx.strokeRect(...inset(COVER.inner - 0.004))

	// Aspereza: verniz no painel (brilho), um pouco menos nos fundos vinho, fosco no disco do medalhão. As arestas
	// gastas perdem o verniz (curvatureWear deixa o convexo mais áspero).
	rough.fillStyle = 'rgb(120 120 120)'
	rough.fillRect(0, 0, width, rows)
	rough.fillStyle = 'rgb(85 85 85)'
	rough.fillRect(...inset(COVER.inner))
	circle(rough, MEDALLION.surround[0])
	rough.fillStyle = 'rgb(190 190 190)'
	rough.fill()
	grunge(rough, width, rows, 'rgb(150 150 150)', 13, 30)

	// Relevo fino. Os relevos de geometria também entram aqui, com o topo arredondado (forma preenchida e borrada) e
	// um sulco no pé: o normal map arredonda o topo chato da extrusão e afunda o contato com o couro.
	height.fillStyle = `rgb(${FLAT} ${FLAT} ${FLAT})`
	height.fillRect(0, 0, width, rows)
	blurLayer(height, rows * 0.004, (layer) => {
		layer.strokeStyle = 'rgb(70 70 70)'
		outlineRelief(layer, 0.4)
	})
	blurLayer(height, rows * 0.006, (layer) => {
		layer.fillStyle = 'rgb(200 200 200)'
		for (const shape of shapes) {
			path(layer, shape, true)
			layer.fill()
		}
		for (const [x, y] of KNOBS) {
			circle(layer, 0.03, y, x)
			layer.fill()
		}
	})
	grain(height, width, rows, 7, Math.max(rows / 170, 2.5), 8)
	height.lineCap = 'round'
	height.strokeStyle = 'rgb(60 60 60)'
	height.lineWidth = 0.008 * k
	for (const t of TENDRILS) {
		path(height, t)
		height.stroke()
	}
	height.setLineDash([0.018 * k, 0.014 * k])
	height.lineWidth = 0.006 * k
	height.strokeRect(...inset((COVER.rim + COVER.track) / 2 - 0.02))
	height.setLineDash([])
	height.lineWidth = 0.004 * k
	for (const leaf of LEAVES) {
		const rib = [-1, 1].map((side): Point => [
			leaf.at[0] + side * Math.cos(leaf.angle) * leaf.length * 0.45,
			leaf.at[1] + side * Math.sin(leaf.angle) * leaf.length * 0.45,
		])
		path(height, rib)
		height.stroke()
	}
	curvatureWear(ctx, rough, height, width, rows, rows * 0.006, rgb(PALETTE.glint))
	return {
		color: colorTexture(canvas),
		normal: normalFromHeight(height, width, rows, 1.3),
		roughness: grayTexture(roughCanvas),
	}
}

// Couro do corpo (contracapa, lombada, forro): vinho com manchas avermelhadas.
function paintLeather(size: number): Painted {
	const [canvas, ctx] = canvas2d(size, size, true)
	ctx.fillStyle = PALETTE.body
	ctx.fillRect(0, 0, size, size)
	grunge(ctx, size, size, PALETTE.bodyGlint, 5, 50)
	const [roughCanvas, rough] = canvas2d(size, size, true)
	rough.fillStyle = 'rgb(115 115 115)'
	rough.fillRect(0, 0, size, size)
	const [, height] = canvas2d(size, size, true)
	height.fillStyle = `rgb(${FLAT} ${FLAT} ${FLAT})`
	height.fillRect(0, 0, size, size)
	grain(height, size, size, 9, Math.max(size / 85, 2.5), 10)
	curvatureWear(ctx, rough, height, size, size, 3, rgb(PALETTE.bodyGlint))
	return {
		color: colorTexture(canvas),
		normal: normalFromHeight(height, size, size, 1.2),
		roughness: grayTexture(roughCanvas),
	}
}

// Tira: vermelho com a borda gasta clara, miolo mais escuro, costura nas bordas e um enfeite gravado em cada ponta.
// A placa oval da lombada usa a mesma textura (borda clara, centro escuro).
function paintStrap(): Painted {
	const width = 512
	const rows = 128
	const [canvas, ctx] = canvas2d(width, rows, true)
	ctx.fillStyle = PALETTE.strapEdge
	ctx.fillRect(0, 0, width, rows)
	ctx.save()
	ctx.filter = 'blur(8px)'
	ctx.fillStyle = PALETTE.strap
	ctx.fillRect(16, 16, width - 32, rows - 32)
	ctx.fillStyle = 'rgb(70 8 16 / 0.45)'
	ctx.fillRect(width * 0.3, rows * 0.3, width * 0.4, rows * 0.4)
	ctx.restore()
	grunge(ctx, width, rows, PALETTE.strapEdge, 3, 30)

	const [, height] = canvas2d(width, rows, true)
	height.fillStyle = `rgb(${FLAT} ${FLAT} ${FLAT})`
	height.fillRect(0, 0, width, rows)
	grain(height, width, rows, 4, 5, 40)
	// Costura.
	for (const c of [ctx, height]) {
		c.strokeStyle = c === ctx ? 'rgb(60 10 16 / 0.6)' : 'rgb(80 80 80)'
		c.lineWidth = 3
		c.setLineDash([10, 8])
		c.beginPath()
		c.moveTo(14, 18)
		c.lineTo(width - 14, 18)
		c.moveTo(14, rows - 18)
		c.lineTo(width - 14, rows - 18)
		c.stroke()
		c.setLineDash([])
	}
	// Enfeite gravado: um losango com volutas, em cada ponta.
	for (const cx of [width * 0.09, width * 0.91]) {
		for (const c of [ctx, height]) {
			c.strokeStyle = c === ctx ? 'rgb(225 120 110 / 0.7)' : 'rgb(60 60 60)'
			c.lineWidth = 3
			c.beginPath()
			c.moveTo(cx - 22, rows / 2)
			c.lineTo(cx, rows / 2 - 14)
			c.lineTo(cx + 22, rows / 2)
			c.lineTo(cx, rows / 2 + 14)
			c.closePath()
			c.moveTo(cx - 22, rows / 2)
			c.quadraticCurveTo(cx - 36, rows / 2 - 20, cx - 30, rows / 2 - 30)
			c.moveTo(cx - 22, rows / 2)
			c.quadraticCurveTo(cx - 36, rows / 2 + 20, cx - 30, rows / 2 + 30)
			c.stroke()
		}
	}
	// Aspereza: o miolo tem verniz (brilha), a borda gasta fica fosca.
	const [roughCanvas, rough] = canvas2d(width, rows, true)
	rough.fillStyle = 'rgb(175 175 175)'
	rough.fillRect(0, 0, width, rows)
	rough.filter = 'blur(8px)'
	rough.fillStyle = 'rgb(110 110 110)'
	rough.fillRect(16, 16, width - 32, rows - 32)
	rough.filter = 'none'
	curvatureWear(ctx, rough, height, width, rows, 3, rgb(PALETTE.strapEdge))
	return {
		color: colorTexture(canvas),
		normal: normalFromHeight(height, width, rows, 1.3),
		roughness: grayTexture(roughCanvas),
	}
}

// Metal gasto: a cor é um off-white sujo (multiplica a cor do material), com manchas escuras e riscos claros; a
// aspereza varia entre polido (riscos, partes altas) e fosco (manchas). Repete em mosaico.
function paintMetal(): { color: Texture; roughness: Texture } {
	const size = 256
	const random = seeded(21)
	const [colorCanvas, color] = canvas2d(size, size, true)
	const [roughCanvas, rough] = canvas2d(size, size, true)
	const blotch = valueNoise(size, size, 24, random)
	const speck = valueNoise(size, size, 4, random)
	const c = color.createImageData(size, size)
	const r = rough.createImageData(size, size)
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			const dirt = Math.max(blotch(x, y) - 0.5, 0) * 1.1 + Math.max(speck(x, y) - 0.72, 0) * 0.8
			const i = (y * size + x) * 4
			const shade = 255 * (1 - Math.min(dirt, 0.35))
			c.data[i] = shade * 0.98
			c.data[i + 1] = shade * 0.95
			c.data[i + 2] = shade * 0.94
			c.data[i + 3] = 255
			r.data[i] = r.data[i + 1] = r.data[i + 2] = 60 + blotch(x, y) * 70 + dirt * 160
			r.data[i + 3] = 255
		}
	color.putImageData(c, 0, 0)
	rough.putImageData(r, 0, 0)
	// Riscos: claros na cor e polidos (menos ásperos).
	color.strokeStyle = 'rgb(255 255 255 / 0.5)'
	rough.strokeStyle = 'rgb(50 50 50 / 0.6)'
	for (let i = 0; i < 60; i++) {
		const x = random() * size
		const y = random() * size
		const a = random() * Math.PI
		const l = 6 + random() * 24
		for (const ctx of [rough, color]) {
			ctx.beginPath()
			ctx.moveTo(x, y)
			ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
			ctx.stroke()
		}
	}
	const textures = { color: colorTexture(colorCanvas), roughness: grayTexture(roughCanvas) }
	for (const texture of Object.values(textures)) texture.wrapS = texture.wrapT = RepeatWrapping
	return textures
}

// Faixa do atlas em v: [base, topo].
export type Band = [number, number]

// Faixas do atlas do papel (o canvas é virado: a linha 0 fica em v = 1). `spreads`: as aberturas de duas páginas, em
// grade. `edge`: v do corte das folhas (u segue a altura da pilha). `lining`: couro escuro da guarda, no forro da capa.
export type PaperBands = { spreads: SpreadCell[]; edge: number; lining: Band }

// Proporção das duas páginas abertas lado a lado.
const SPREAD_ASPECT = (2 * PAGE.width) / PAGE.height
// Aberturas por linha da grade do atlas, e a largura de cada uma em relação à textura da capa: 9 aberturas numa
// coluna só passariam do tamanho máximo de textura de alguns aparelhos.
const GRID = 3
const SPREAD_SCALE = 0.75

// Uma linha de escrita à mão: traços ondulados de espessura irregular, com espaços entre as palavras.
function handwriting(ctx: Ctx, x0: number, x1: number, y: number, size: number, random: () => number): void {
	let x = x0
	while (x < x1) {
		const word = Math.min(size * (1 + random() * 3), x1 - x)
		const phase = random() * Math.PI * 2
		ctx.lineWidth = size * (0.12 + random() * 0.1)
		ctx.beginPath()
		for (let dx = 0; dx <= word; dx += size * 0.18) {
			const wave = Math.sin(dx / (size * 0.22) + phase) * size * 0.22 + (random() - 0.5) * size * 0.12
			if (dx === 0) ctx.moveTo(x + dx, y + wave)
			else ctx.lineTo(x + dx, y + wave)
		}
		ctx.stroke()
		x += word + size * (0.5 + random() * 0.4)
	}
}

// Polígonos inscritos de cada sigilo, em graus a partir do centro.
const SIGIL_SHAPES = {
	triangle: [[-90, 30, 150]],
	hexagram: [
		[-90, 30, 150],
		[90, 210, 330],
	],
	square: [[-90, 0, 90, 180]],
} as const

type SigilShape = keyof typeof SIGIL_SHAPES

// Sigilo em traço fino: círculo, polígonos inscritos, pontos nos vértices e raios curtos, como um diagrama no grimório.
function sigil(ctx: Ctx, cx: number, cy: number, r: number, shape: SigilShape): void {
	ctx.beginPath()
	ctx.arc(cx, cy, r, 0, Math.PI * 2)
	ctx.moveTo(cx + r * 0.78, cy)
	ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2)
	const corners: number[][] = []
	for (const polygon of SIGIL_SHAPES[shape]) {
		const points = polygon.map((deg) => [
			cx + Math.cos((deg * Math.PI) / 180) * r * 0.78,
			cy + Math.sin((deg * Math.PI) / 180) * r * 0.78,
		])
		points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
		ctx.closePath()
		corners.push(...points)
	}
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2
		ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
		ctx.lineTo(cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 1.12)
	}
	ctx.stroke()
	for (const [x, y] of corners) {
		ctx.beginPath()
		ctx.arc(x, y, r * 0.06, 0, Math.PI * 2)
		ctx.fill()
	}
}

// Página da abertura: 0 esquerda, 1 direita.
type Side = 0 | 1

// O que muda de uma abertura para outra: a semente da escrita e das manchas, a letra da capitular crimson (sempre no
// alto da página da direita) e o sigilo (página e faixa vertical, em fração da altura).
type SpreadLayout = {
	seed: number
	capital: string
	figure: { side: Side; top: number; bottom: number; shape: SigilShape }
}

// Três sigilos que se revezam. Na página da direita, o sigilo fica embaixo, longe da capitular.
const FIGURES: SpreadLayout['figure'][] = [
	{ side: 0, top: 0.5, bottom: 0.78, shape: 'triangle' },
	{ side: 1, top: 0.54, bottom: 0.84, shape: 'hexagram' },
	{ side: 0, top: 0.16, bottom: 0.42, shape: 'square' },
]

// As aberturas que as folhas vão revelando, em ciclo: cada uma com uma letra do nome na capitular, em ordem, e escrita
// própria. A primeira é a do livro aberto em repouso (a do pôster) e a de cada feitiço.
const NAME = 'GUILHERME'
const SPREADS: SpreadLayout[] = NAME.split('').map((capital, i) => ({
	seed: 31 + 16 * i,
	capital,
	figure: FIGURES[i % FIGURES.length],
}))

// Uma abertura em pergaminho envelhecido (bordas escuras e manchadas, escrita à mão discreta, capitular crimson e um
// sigilo), desenhada a partir da linha 0 do contexto.
function paintSpread(
	ctx: Ctx,
	width: number,
	spreadRows: number,
	{ seed, capital, figure }: SpreadLayout,
): void {
	const random = seeded(seed)
	const page = width / 2

	// Pergaminho: base morna, manchas largas, bordas escurecidas.
	ctx.fillStyle = 'rgb(200 176 136)'
	ctx.fillRect(0, 0, width, spreadRows)
	for (let i = 0; i < 26; i++) {
		const x = random() * width
		const y = random() * spreadRows
		const r = (0.04 + random() * 0.12) * width
		const stain = ctx.createRadialGradient(x, y, 0, x, y, r)
		const dark = random() < 0.55
		stain.addColorStop(0, dark ? 'rgb(130 90 50 / 0.16)' : 'rgb(235 215 175 / 0.2)')
		stain.addColorStop(1, 'rgb(0 0 0 / 0)')
		ctx.fillStyle = stain
		ctx.fillRect(0, 0, width, spreadRows)
	}
	for (const x0 of [0, page]) {
		const edge = ctx.createRadialGradient(
			x0 + page / 2,
			spreadRows / 2,
			spreadRows * 0.3,
			x0 + page / 2,
			spreadRows / 2,
			spreadRows * 0.78,
		)
		edge.addColorStop(0, 'rgb(90 52 22 / 0)')
		edge.addColorStop(1, 'rgb(90 52 22 / 0.6)')
		ctx.fillStyle = edge
		ctx.fillRect(x0, 0, page, spreadRows)
	}

	// Escrita: tinta sépia, bem discreta.
	const line = spreadRows * 0.036
	const margin = page * 0.14
	const cap = line * 3
	ctx.lineCap = 'round'
	ctx.lineJoin = 'round'
	ctx.strokeStyle = 'rgb(60 34 22 / 0.5)'
	const sigilTop = spreadRows * figure.top
	const sigilBottom = spreadRows * figure.bottom
	for (const side of [0, 1] as const) {
		const x0 = side * page
		for (let y = spreadRows * 0.13, n = 0; y < spreadRows * 0.88; y += line, n++) {
			if (side === figure.side && y > sigilTop && y < sigilBottom) continue
			const indent = side === 1 && n < 3 ? cap + line * 0.5 : n % 8 === 0 ? line : 0
			const end = x0 + page - margin - (n % 8 === 7 ? page * 0.35 * random() : 0)
			handwriting(ctx, x0 + margin + indent, end, y, line * 0.62, random)
		}
	}
	ctx.strokeStyle = ctx.fillStyle = 'rgb(60 34 22 / 0.55)'
	ctx.lineWidth = Math.max(1, line * 0.07)
	const sigilX = figure.side * page + page / 2
	sigil(ctx, sigilX, (sigilTop + sigilBottom) / 2, (sigilBottom - sigilTop) * 0.4, figure.shape)
	ctx.fillStyle = 'rgb(160 6 34)'
	ctx.font = `700 ${cap * 1.15}px serif`
	ctx.textBaseline = 'top'
	ctx.fillText(capital, page + margin, spreadRows * 0.13 - line * 0.6)
}

// Atlas do papel: as aberturas (em grade), o corte das folhas empilhadas e a guarda de couro escuro.
function paintPaper(size: number): { texture: Texture; bands: PaperBands } {
	const spreadWidth = Math.round(size * SPREAD_SCALE)
	const spreadRows = Math.round(spreadWidth / SPREAD_ASPECT)
	const width = spreadWidth * GRID
	const pageRows = spreadRows * Math.ceil(SPREADS.length / GRID)
	// Faixa alta o bastante para os mipmaps menores não misturarem o corte com as páginas e a guarda.
	const edgeRows = 64
	const liningRows = 96
	const rows = pageRows + edgeRows + liningRows
	const [canvas, ctx] = canvas2d(width, rows)
	const random = seeded(73)
	const at = (i: number) => [(i % GRID) * spreadWidth, Math.floor(i / GRID) * spreadRows]

	SPREADS.forEach((layout, i) => {
		const [x, y] = at(i)
		ctx.save()
		ctx.translate(x, y)
		ctx.beginPath()
		ctx.rect(0, 0, spreadWidth, spreadRows)
		ctx.clip()
		paintSpread(ctx, spreadWidth, spreadRows, layout)
		ctx.restore()
	})

	// Corte das folhas: papel liso com poucos fios finos e suaves ao longo da grossura (u). Fios demais (um por
	// folha) viram ruído de longe, quando a borda tem poucos pixels.
	ctx.save()
	ctx.beginPath()
	ctx.rect(0, pageRows, width, edgeRows)
	ctx.clip()
	const edge = ctx.createLinearGradient(0, 0, width, 0)
	edge.addColorStop(0, 'rgb(150 122 86)')
	edge.addColorStop(0.08, 'rgb(196 174 136)')
	edge.addColorStop(0.92, 'rgb(196 174 136)')
	edge.addColorStop(1, 'rgb(170 144 104)')
	ctx.fillStyle = edge
	ctx.fillRect(0, pageRows, width, edgeRows)
	ctx.filter = `blur(${width / 700}px)`
	ctx.lineWidth = width / 1000
	for (let i = 0; i < 48; i++) {
		const x = random() * width
		ctx.strokeStyle = random() < 0.5 ? 'rgb(110 82 50 / 0.22)' : 'rgb(235 220 190 / 0.25)'
		ctx.beginPath()
		ctx.moveTo(x, pageRows - 4)
		ctx.lineTo(x, pageRows + edgeRows + 4)
		ctx.stroke()
	}
	ctx.restore()

	// Guarda: couro vinho escuro com manchas.
	ctx.fillStyle = 'rgb(46 12 16)'
	ctx.fillRect(0, pageRows + edgeRows, width, liningRows)

	const v = (row: number) => 1 - row / rows
	const texture = colorTexture(canvas)
	// A borda das pilhas é vista bem de lado: mais amostras anisotrópicas para o corte não granular.
	texture.anisotropy = 8
	return {
		texture,
		bands: {
			spreads: SPREADS.map((_, i): SpreadCell => {
				const [x, y] = at(i)
				return { u: [x / width, (x + spreadWidth) / width], v: [v(y + spreadRows), v(y)] }
			}),
			edge: v(pageRows + edgeRows / 2),
			lining: [v(rows), v(pageRows + edgeRows)],
		},
	}
}

export type GrimoireTextures = {
	cover: Painted
	leather: Painted
	strap: Painted
	metal: { color: Texture; roughness: Texture }
	paper: { texture: Texture; bands: PaperBands }
}

// `size`: altura da textura da capa (1024 no desktop, 512 no celular).
export function createGrimoireTextures(size: number): GrimoireTextures {
	return {
		cover: paintCover(size),
		leather: paintLeather(size / 2),
		strap: paintStrap(),
		metal: paintMetal(),
		paper: paintPaper(size),
	}
}
