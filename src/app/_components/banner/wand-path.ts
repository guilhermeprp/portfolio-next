// Geometria do gesto da varinha: mede as letras do título e traça o caminho da faísca, com o tempo de cada ponto.
// Tudo em coordenadas do próprio título (o canvas e a estrela moram dentro dele e acompanham os transforms do hero).

export type Point = { x: number; y: number }
export type Sample = Point & { t: number; word: number }
type Mark = Point & { word: number }
type MeasuredLetter = Point & { el: HTMLElement; word: number }
type MeasuredWord = {
	el: HTMLElement
	x0: number
	x1: number
	y: number
	line: number
	letters: MeasuredLetter[]
}
export type MeasuredTitle = { em: number; words: MeasuredWord[]; letters: MeasuredLetter[] }

// Posição de layout dentro do título (soma de offsetLeft/Top): ignora os transforms do zoom do pre-loader e da saída do hero.
export function offsetWithin(el: HTMLElement, root: HTMLElement): Point {
	let x = 0
	let y = 0
	let node: HTMLElement | null = el
	while (node && node !== root) {
		x += node.offsetLeft
		y += node.offsetTop
		node = node.offsetParent as HTMLElement | null
	}
	return { x, y }
}

export function measureTitle(title: HTMLElement): MeasuredTitle {
	const em = parseFloat(getComputedStyle(title).fontSize) || 48
	const letters: MeasuredLetter[] = []
	let lastTop = -Infinity
	let line = -1
	const words = Array.from(title.querySelectorAll<HTMLElement>('[data-w]')).map((wordEl, word) => {
		const at = offsetWithin(wordEl, title)
		if (at.y > lastTop + em * 0.5) line++
		lastTop = at.y
		const own = Array.from(wordEl.querySelectorAll<HTMLElement>('[data-c]')).map((el) => {
			const pos = offsetWithin(el, title)
			const letter = { el, word, x: pos.x + el.offsetWidth / 2, y: pos.y + el.offsetHeight * 0.58 }
			letters.push(letter)
			return letter
		})
		return { el: wordEl, x0: at.x, x1: at.x + wordEl.offsetWidth, y: own[0]?.y ?? at.y, line, letters: own }
	})
	return { em, words, letters }
}

// Catmull-Rom centrípeta: passa pelos pontos sem formar laçadas nem bicos, mesmo com espaçamentos desiguais.
function centripetal(points: Mark[], perSpan = 14): Mark[] {
	const out: Mark[] = []
	const knot = (a: Point, b: Point) => Math.max(1e-3, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)))
	const lerp = (a: Point, b: Point, ta: number, tb: number, t: number): Point => ({
		x: ((tb - t) * a.x + (t - ta) * b.x) / (tb - ta),
		y: ((tb - t) * a.y + (t - ta) * b.y) / (tb - ta),
	})
	for (let i = 0; i < points.length - 1; i++) {
		const p1 = points[i]
		const p2 = points[i + 1]
		const p0 = points[i - 1] ?? { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y }
		const p3 = points[i + 2] ?? { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y }
		const t1 = knot(p0, p1)
		const t2 = t1 + knot(p1, p2)
		const t3 = t2 + knot(p2, p3)
		const word = p1.word === p2.word ? p1.word : -1
		for (let j = i ? 1 : 0; j <= perSpan; j++) {
			const t = t1 + ((t2 - t1) * j) / perSpan
			const a1 = lerp(p0, p1, 0, t1, t)
			const a2 = lerp(p1, p2, t1, t2, t)
			const a3 = lerp(p2, p3, t2, t3, t)
			const b1 = lerp(a1, a2, 0, t2, t)
			const b2 = lerp(a2, a3, t1, t3, t)
			out.push({ ...lerp(b1, b2, t1, t2, t), word: j === perSpan ? p2.word : word })
		}
	}
	return out
}

// Tempo macio, como a mão de um regente: a velocidade cai um pouco nas curvas (curvatura em média móvel, sem trancos)
// e o gesto todo sai e chega devagar (metade linear, metade smoothstep), sem parar no meio.
function softTiming(poly: Mark[], em: number, duration: number, bend: number): Sample[] {
	const raw = poly.map((b, i) => {
		if (!i) return null
		const a = poly[i - 1]
		const c = poly[Math.min(poly.length - 1, i + 1)]
		const len = Math.hypot(b.x - a.x, b.y - a.y)
		const turn = Math.abs(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x))
		const angle = turn > Math.PI ? 2 * Math.PI - turn : turn
		return { len, k: len > 0 ? angle / len : 0 }
	})
	const costs = raw.map((r, i) => {
		if (!r) return 0
		const near = raw.slice(Math.max(1, i - 6), i + 7).filter((q) => q !== null)
		const curvature = near.reduce((sum, q) => sum + q.k, 0) / near.length
		return r.len * (1 + bend * em * curvature)
	})
	const total = costs.reduce((sum, c) => sum + c, 0) || 1
	const position = (u: number) => 0.5 * u + 0.5 * u * u * (3 - 2 * u)
	const timeAt = (fraction: number) => {
		let lo = 0
		let hi = 1
		for (let k = 0; k < 24; k++) {
			const mid = (lo + hi) / 2
			if (position(mid) < fraction) lo = mid
			else hi = mid
		}
		return lo
	}
	let acc = 0
	return poly.map((p, i) => {
		acc += costs[i]
		return { ...p, t: timeAt(acc / total) * duration }
	})
}

const CURVE = 0.5
const SPEED = 1.3

// Uma ondulação larga por palavra (alternando o lado), arcos baixos entre as palavras, um S na troca de linha e,
// depois de revelar tudo, um arco suave de volta até o pingo do "i", onde a faísca pousa.
export function wandPath(title: MeasuredTitle, dot: Point): Sample[] {
	const { words, em } = title
	const first = words[0]
	const last = words[words.length - 1]
	const marks: Mark[] = [
		{ x: first.x0 - 1.5 * em, y: first.y + 0.8 * em * CURVE, word: -1 },
		{ x: first.x0 - 0.55 * em, y: first.y + 0.1 * em * CURVE, word: -1 },
	]
	words.forEach((w, i) => {
		const side = i % 2 ? 1 : -1
		const span = Math.max(1, w.x1 - w.x0)
		for (const l of w.letters) {
			const u = (l.x - w.x0) / span
			marks.push({ x: l.x, y: w.y + side * Math.sin(Math.PI * u) * 0.2 * em * CURVE, word: i })
		}
		const next = words[i + 1]
		if (!next) return
		if (next.line === w.line) {
			marks.push({ x: (w.x1 + next.x0) / 2, y: w.y - side * 0.38 * em * CURVE, word: -1 })
			return
		}
		const gap = next.y - w.y
		marks.push({ x: w.x1 + 0.6 * em, y: w.y + gap * 0.3, word: -1 })
		marks.push({ x: (w.x1 + next.x0) / 2, y: w.y + gap * 0.55, word: -1 })
		marks.push({ x: next.x0 - 0.7 * em, y: next.y - 0.05 * em, word: -1 })
	})
	const reach = last.x1 + 0.7 * em - dot.x
	const crest = Math.min(dot.y, last.y) - Math.min(1.6 * em, 0.55 * em + reach * 0.12)
	marks.push(
		{ x: last.x1 + 0.35 * em, y: last.y + 0.05 * em, word: -1 },
		{ x: last.x1 + 0.7 * em, y: last.y - 0.4 * em * 0.6, word: -1 },
		{ x: dot.x + reach * 0.5, y: crest, word: -1 },
		{ x: dot.x + 0.3 * em, y: dot.y - 0.4 * em, word: -1 },
		{ ...dot, word: -1 },
	)
	// Mais letras, gesto mais longo; a volta ao pingo ganha tempo pela distância.
	const base = Math.min(3800, Math.max(2300, 1100 + title.letters.length * 70)) * 1.08
	const duration = (base + Math.min(1100, (reach / em) * 110)) / SPEED
	return softTiming(centripetal(marks), em, duration, 0.9 * CURVE)
}

// Quando a ponta passa por cada letra e quando deixa cada palavra.
export function passTimes(
	title: MeasuredTitle,
	samples: Sample[],
): { letters: number[]; wordEnds: number[] } {
	const letters = title.letters.map((l) => {
		const hit = samples.find((s) => s.word === l.word && s.x >= l.x - title.em * 0.05)
		const fallback = samples.findLast((s) => s.word === l.word)
		return (hit ?? fallback ?? samples[samples.length - 1]).t
	})
	const wordEnds = title.words.map((_, w) =>
		Math.max(...letters.filter((_, i) => title.letters[i].word === w)),
	)
	return { letters, wordEnds }
}
