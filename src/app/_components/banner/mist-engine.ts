// Motor da névoa arcana do hero, na thread principal. Vai num chunk à parte (import dinâmico em hero-mist.tsx), fora
// do JS inicial. Aqui fica o que depende da página: ponteiro, luz da varinha, posição do título, tamanho, rolagem e aba.
// O WebGL fica num worker (mist-worker.ts), porque criar o contexto e compilar o shader esperam a GPU.
import { publishMist } from '@/shared/lib/mist-ready'
import { createMistPointer } from './mist-pointer'
import { createMistWandLight, MIST_LIGHTS } from './mist-wand-light'
import type { FromMistWorker, MistFrame, ToMistWorker } from './mist-worker'

const APPEAR_SECONDS = 0.6
const MAX_DPR = 1.5
// Meia resolução: a fumaça é macia e o CSS amplia sem perda visível.
const RESOLUTION = 0.5
// Um quadro longo (aba voltando, aparelho lento) não pode dar um salto na animação.
const MAX_DT = 0.05

const easeOut = (t: number) => 1 - (1 - Math.min(t, 1)) ** 3

// Retângulo do título em pixels do canvas (origem embaixo, como o gl_FragCoord). Medido em relação ao canvas, então
// vale mesmo durante o zoom de entrada do pre-loader (os dois estão na mesma escala).
function measureVeil(
	canvas: HTMLCanvasElement,
	title: Element,
	width: number,
): [number, number, number, number] {
	const box = canvas.getBoundingClientRect()
	const rect = title.getBoundingClientRect()
	const k = width / Math.max(box.width, 1)
	return [
		(rect.left - box.left) * k,
		(box.bottom - rect.bottom) * k,
		(rect.right - box.left) * k,
		(box.bottom - rect.top) * k,
	]
}

// Laço de quadros que só corre com o elemento na tela, a aba visível e `enabled` ligado. `frame` recebe o `dt` em
// segundos, já limitado.
function createFrameLoop(target: Element, frame: (dt: number) => void) {
	let frameId = 0
	let last = 0
	let enabled = false
	let visible = true

	const tick = (now: number) => {
		frameId = requestAnimationFrame(tick)
		const dt = last ? Math.min((now - last) / 1000, MAX_DT) : 0
		last = now
		frame(dt)
	}
	const play = () => {
		if (frameId || !enabled || !visible || document.hidden) return
		last = 0
		frameId = requestAnimationFrame(tick)
	}
	const pause = () => {
		cancelAnimationFrame(frameId)
		frameId = 0
	}
	const onVisibility = () => (document.hidden ? pause() : play())
	const viewObserver = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting
		if (visible) play()
		else pause()
	})
	viewObserver.observe(target)
	document.addEventListener('visibilitychange', onVisibility)

	return {
		setEnabled(value: boolean): void {
			enabled = value
			if (enabled) play()
			else pause()
		},
		destroy(): void {
			pause()
			viewObserver.disconnect()
			document.removeEventListener('visibilitychange', onVisibility)
		},
	}
}

// Monta a névoa dentro de `root` e devolve a limpeza. Sem OffscreenCanvas ou sem WebGL com GPU, fica o fundo estático.
export function mountMist(root: HTMLElement, canvasClass: string): () => void {
	const canvas = document.createElement('canvas')
	if (!('transferControlToOffscreen' in canvas)) {
		publishMist('none')
		return () => {}
	}
	canvas.className = canvasClass
	root.append(canvas)

	const worker = new Worker(new URL('./mist-worker.ts', import.meta.url))
	const send = (message: ToMistWorker, transfer: Transferable[] = []) => worker.postMessage(message, transfer)
	const offscreen = canvas.transferControlToOffscreen()
	send({ canvas: offscreen, lights: MIST_LIGHTS }, [offscreen])

	const heading = document.getElementById('hero-title')
	const title = heading?.parentElement ?? null
	const pointer = createMistPointer(canvas, root.closest('section'))
	// A luz da estrela some junto com o bloco do título na saída do hero.
	const wand = createMistWandLight(canvas, heading?.closest('#home > div') ?? null)
	const size: [number, number] = [1, 1]
	let veil: MistFrame['uVeil'] = [0, 0, 0, 0]
	let veilDirty = true
	let time = 0
	// A entrada usa o relógio real (o `dt` vem limitado): num aparelho lento ela não se arrasta.
	let bornAt = 0

	const nextFrame = (dt: number): MistFrame => {
		time += dt
		pointer.step(dt)
		wand.step(dt, size)
		if (veilDirty && title) {
			veilDirty = false
			veil = measureVeil(canvas, title, size[0])
		}
		const k = size[0] / Math.max(canvas.clientWidth, 1)
		const [cx, cy, open] = pointer.cursor
		const { ripple } = pointer
		return {
			uRes: size,
			uTime: [time + 40],
			uCursor: [cx * k, size[1] - cy * k, open],
			uRipple: [ripple.x * k, size[1] - ripple.y * k, ripple.age, ripple.power],
			uVeil: veil,
			uAppear: [easeOut((performance.now() - bornAt) / 1000 / APPEAR_SECONDS)],
			uLights: wand.lights,
			uLightR: [wand.radius() * k],
		}
	}
	// "Pronta" é o primeiro quadro enviado ao worker, não o 'ready' dele: o 'ready' só diz que o shader compilou, e
	// o canvas ainda está vazio. A entrada (APPEAR_SECONDS) começa nesse quadro, então a faísca parte junto com ela.
	let firstFrameSent = false
	const loop = createFrameLoop(canvas, (dt) => {
		send({ frame: nextFrame(dt) })
		if (firstFrameSent) return
		firstFrameSent = true
		publishMist('ready')
	})

	const resize = () => {
		const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR) * RESOLUTION
		size[0] = Math.max(1, Math.round(canvas.clientWidth * ratio))
		size[1] = Math.max(1, Math.round(canvas.clientHeight * ratio))
		veilDirty = true
		send({ size: [size[0], size[1]] })
	}
	// O título muda de tamanho com a troca de fonte e com a rotação: remede no próximo quadro.
	const markVeil = () => {
		veilDirty = true
	}
	const canvasObserver = new ResizeObserver(resize)
	canvasObserver.observe(canvas)
	const titleObserver = new ResizeObserver(markVeil)
	if (title) titleObserver.observe(title)

	const destroy = () => {
		loop.destroy()
		worker.terminate()
		pointer.destroy()
		wand.destroy()
		canvasObserver.disconnect()
		titleObserver.disconnect()
		canvas.remove()
	}

	worker.onmessage = ({ data }: MessageEvent<FromMistWorker>) => {
		if (data === 'failed') {
			publishMist('none')
			return destroy()
		}
		if (data === 'ready') bornAt = performance.now()
		// Contexto perdido antes de desenhar: a faísca não espera a volta dele.
		if (data === 'lost' && !firstFrameSent) publishMist('none')
		loop.setEnabled(data === 'ready')
	}
	// O script do worker não carregou: fica o fundo estático.
	worker.onerror = () => {
		publishMist('none')
		destroy()
	}

	return destroy
}
