// A faísca do gesto: ponta brilhante, fita e poeira num canvas que só existe enquanto o gesto dura.
// A fita é o trecho percorrido nos últimos RIBBON_MS: larga e intensa na ponta, fina e apagada na cauda.
import { hasWandLightListeners, publishWandLight } from '@/shared/lib/wand-light'
import type { Point, Sample } from './wand-path'

const RIBBON_MS = 300
const MAX_MOTES = 40
const GLOW = (alpha: number) => `hsl(220 30% 96% / ${alpha.toFixed(3)})`

type Mote = Point & { vx: number; vy: number; life: number }

export function playRibbon({
	parent,
	samples,
	em,
	delay,
	onDone,
}: {
	parent: HTMLElement
	samples: Sample[]
	em: number
	delay: number
	onDone: () => void
}): () => void {
	const pad = 1.5 * em
	const xs = samples.map((s) => s.x)
	const ys = samples.map((s) => s.y)
	const ox = Math.min(...xs) - pad
	const oy = Math.min(...ys) - pad
	const width = Math.max(...xs) + pad - ox
	const height = Math.max(...ys) + pad - oy
	const dpr = Math.min(2, window.devicePixelRatio || 1)
	const canvas = document.createElement('canvas')
	canvas.setAttribute('aria-hidden', 'true')
	canvas.width = Math.round(width * dpr)
	canvas.height = Math.round(height * dpr)
	Object.assign(canvas.style, {
		position: 'absolute',
		top: '0',
		left: '0',
		width: `${width}px`,
		height: `${height}px`,
		pointerEvents: 'none',
		transform: `translate(${ox}px, ${oy}px)`,
	})
	parent.appendChild(canvas)
	const ctx = canvas.getContext('2d')
	const total = samples[samples.length - 1].t
	const t0 = performance.now() + delay
	// Relógio: uma Web Animation vazia criada na mesma tarefa que as letras começa no mesmo quadro que elas
	// (a Web Animation só começa no quadro seguinte ao que foi criada, e o rAF não sabe disso).
	const clock = canvas.animate([], { duration: delay + total + RIBBON_MS + 4000 })
	const motes: Mote[] = []
	let head = 0
	let frame = 0
	let last: Point | null = null

	const stroke = (a: Point, b: Point, alpha: number, lineWidth: number) => {
		if (!ctx) return
		ctx.beginPath()
		ctx.moveTo(a.x, a.y)
		ctx.lineTo(b.x, b.y)
		ctx.strokeStyle = GLOW(alpha)
		ctx.lineWidth = lineWidth
		ctx.stroke()
	}

	const dot = (at: Point, radius: number, alpha: number) => {
		if (!ctx) return
		ctx.fillStyle = GLOW(alpha)
		ctx.beginPath()
		ctx.arc(at.x, at.y, radius, 0, Math.PI * 2)
		ctx.fill()
	}

	// 1 durante o gesto; depois do pouso, cai a 0 enquanto a fita apaga.
	const fadeOutAt = (t: number) => (t > total ? Math.max(0, 1 - (t - total) / RIBBON_MS) : 1)

	// Publica a ponta em pixels da viewport. O canvas acompanha os transforms do título (zoom do pre-loader), então a
	// caixa dele converte as coordenadas locais. Só mede quando alguém escuta.
	const shareLight = (tip: Point, power: number) => {
		if (!hasWandLightListeners()) return
		const box = canvas.getBoundingClientRect()
		const scale = box.width / width
		publishWandLight({
			kind: 'spark',
			x: box.left + (tip.x - ox) * scale,
			y: box.top + (tip.y - oy) * scale,
			power,
		})
	}

	const draw = (t: number) => {
		if (!ctx) return
		ctx.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr)
		ctx.clearRect(ox, oy, width, height)
		ctx.lineCap = 'round'
		const fadeOut = fadeOutAt(t)
		let from = head
		while (from > 0 && samples[from - 1].t >= t - RIBBON_MS) from--
		for (let i = from + 1; i <= head; i++) {
			const k = Math.max(0, 1 - (Math.min(t, total) - samples[i].t) / RIBBON_MS) * fadeOut
			if (k <= 0) continue
			stroke(samples[i - 1], samples[i], k * 0.16, em * 0.3 * k)
			stroke(samples[i - 1], samples[i], k * k * 0.95, Math.max(0.6, em * 0.075 * k))
		}
		for (const m of motes) dot(m, em * 0.022 + m.life * em * 0.02, Math.max(0, m.life))
		// Ponta: núcleo quase branco com halo. Fica no pingo até a fita apagar, quando a estrela assume.
		const tip = samples[head]
		dot(tip, 13, 0.12)
		dot(tip, 6.5, 0.4)
		dot(tip, 3.5, 1)
	}

	const tick = (now: number) => {
		const t = clock.currentTime !== null ? Number(clock.currentTime) - delay : now - t0
		if (t >= 0) {
			while (head < samples.length - 1 && samples[head + 1].t <= t) head++
			const at = samples[head]
			if (last && t <= total && Math.hypot(at.x - last.x, at.y - last.y) > em * 0.05 && Math.random() < 0.6)
				motes.push({
					x: at.x,
					y: at.y,
					vx: (Math.random() - 0.5) * 1.1,
					vy: Math.random() * 0.8 - 0.2,
					life: 1,
				})
			last = at
		}
		for (const m of motes) {
			m.x += m.vx
			m.y += m.vy
			m.vy += 0.02
			m.life -= 0.025
		}
		while (motes.length && (motes[0].life <= 0 || motes.length > MAX_MOTES)) motes.shift()
		if (t >= 0) {
			draw(t)
			shareLight(samples[head], fadeOutAt(t))
		}
		if (t < total + RIBBON_MS || motes.length) {
			frame = requestAnimationFrame(tick)
			return
		}
		stop()
		onDone()
	}

	const stop = () => {
		cancelAnimationFrame(frame)
		clock.cancel()
		canvas.remove()
	}
	frame = requestAnimationFrame(tick)
	return stop
}
