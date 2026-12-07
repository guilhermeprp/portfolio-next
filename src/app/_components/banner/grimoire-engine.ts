// Motor do grimório na thread principal. Vai num chunk à parte (import dinâmico em grimoire.tsx), que só baixa depois
// do primeiro gesto do visitante no hero; o three vai junto com o worker (grimoire-worker.ts), em outro chunk.
// Aqui fica o que depende da página: tamanho, ponteiro, rolagem e aba.
import { createFrameLoop } from '@/shared/lib/frame-loop'
import { publishGrimoireLight } from '@/shared/lib/grimoire-light'
import type { FromGrimoireWorker, GrimoireFrame, ToGrimoireWorker } from './grimoire-worker'

const DESKTOP_DPR = 2
const MOBILE_DPR = 1.5
// Lado das texturas de couro: o celular gera e guarda um quarto dos pixels.
const DESKTOP_TEXTURE = 1024
const MOBILE_TEXTURE = 512

export type GrimoireStatus = 'drawn' | 'failed' | 'lost'

export type GrimoireCallbacks = {
	onStatus: (status: GrimoireStatus) => void
	// O feitiço terminou e o livro fechou.
	onSpellEnd: () => void
}

export type GrimoireEngine = {
	// Com animação: dispara o feitiço (abre, folheia, enlouquece e fecha sozinho).
	cast: () => void
	// Reduced-motion: quadro parado aberto ou fechado.
	setOpen: (open: boolean) => void
	destroy: () => void
}

const NOOP_ENGINE: GrimoireEngine = { cast: () => {}, setOpen: () => {}, destroy: () => {} }

const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches

function pixelSize(canvas: HTMLCanvasElement): [number, number] {
	const max = isDesktop() ? DESKTOP_DPR : MOBILE_DPR
	const ratio = Math.min(window.devicePixelRatio || 1, max)
	return [
		Math.max(1, Math.round(canvas.clientWidth * ratio)),
		Math.max(1, Math.round(canvas.clientHeight * ratio)),
	]
}

// Monta o canvas do livro dentro de `root` (a caixa do botão). Sem OffscreenCanvas, avisa `failed` e fica o pôster.
// `still` (reduced-motion): o livro não segue o ponteiro nem tem feitiço; cada troca é um quadro parado, e o
// primeiro quadro já sai no estado `open` pedido.
export function mountGrimoire(
	root: HTMLElement,
	canvasClass: string,
	callbacks: GrimoireCallbacks,
	{ still = false, open: initialOpen = false } = {},
): GrimoireEngine {
	const canvas = document.createElement('canvas')
	if (!('transferControlToOffscreen' in canvas)) {
		callbacks.onStatus('failed')
		return NOOP_ENGINE
	}
	canvas.className = canvasClass
	canvas.setAttribute('aria-hidden', 'true')
	root.append(canvas)

	const worker = new Worker(new URL('./grimoire-worker.ts', import.meta.url))
	const send = (message: ToGrimoireWorker, transfer: Transferable[] = []) =>
		worker.postMessage(message, transfer)
	const offscreen = canvas.transferControlToOffscreen()
	send(
		{
			canvas: offscreen,
			size: pixelSize(canvas),
			textureSize: isDesktop() ? DESKTOP_TEXTURE : MOBILE_TEXTURE,
			still,
			open: initialOpen,
		},
		[offscreen],
	)

	let open = initialOpen
	let drawn = false
	const pointer: GrimoireFrame['pointer'] = [0, 0]
	// Cada mudança vinda daqui ganha um número: um `idle` do worker só vale se nada mudou depois do quadro dele.
	let seq = 0

	let hover = false
	const loop = createFrameLoop(canvas, (dt) => send({ frame: { dt, open, hover, pointer, seq } }))
	const wake = () => {
		seq++
		if (drawn) loop.setEnabled(true)
	}

	const onMove = (event: PointerEvent) => {
		if (still || event.pointerType !== 'mouse') return
		const box = root.getBoundingClientRect()
		const nx = (event.clientX - box.left) / Math.max(box.width, 1)
		const ny = (event.clientY - box.top) / Math.max(box.height, 1)
		hover = true
		pointer[0] = nx * 2 - 1
		pointer[1] = ny * 2 - 1
		wake()
	}
	const onLeave = (event: PointerEvent) => {
		if (still || event.pointerType !== 'mouse') return
		pointer[0] = 0
		pointer[1] = 0
		hover = false
		wake()
	}
	root.addEventListener('pointermove', onMove, { passive: true })
	root.addEventListener('pointerleave', onLeave, { passive: true })

	// Brilho do feitiço na névoa: o centro da caixa só é medido de novo depois de rolagem ou mudança de tamanho.
	let boxDirty = true
	const light = { x: 0, y: 0, radius: 0, power: 0 }
	const markBox = () => {
		boxDirty = true
	}
	const shine = (power: number) => {
		if (!power && !light.power) return
		if (power && boxDirty) {
			boxDirty = false
			const box = root.getBoundingClientRect()
			light.x = box.left + box.width / 2
			light.y = box.top + box.height / 2
			light.radius = box.width * 0.6
		}
		light.power = power
		publishGrimoireLight(light)
	}
	window.addEventListener('scroll', markBox, { passive: true })

	const resizeObserver = new ResizeObserver(() => {
		markBox()
		send({ size: pixelSize(canvas) })
	})
	resizeObserver.observe(canvas)

	const destroy = () => {
		loop.destroy()
		worker.terminate()
		resizeObserver.disconnect()
		root.removeEventListener('pointermove', onMove)
		root.removeEventListener('pointerleave', onLeave)
		window.removeEventListener('scroll', markBox)
		shine(0)
		canvas.remove()
	}

	worker.onmessage = ({ data }: MessageEvent<FromGrimoireWorker>) => {
		if (typeof data === 'object') {
			shine(data.glow)
			loop.done()
			if (data.idle && data.frame === seq) loop.setEnabled(false)
			return
		}
		if (data === 'spelled') return callbacks.onSpellEnd()
		if (data === 'failed') destroy()
		drawn = data === 'drawn'
		if (drawn) wake()
		else loop.setEnabled(false)
		callbacks.onStatus(data)
	}
	// O script do worker não carregou: fica o pôster.
	worker.onerror = () => {
		destroy()
		callbacks.onStatus('failed')
	}

	return {
		cast(): void {
			send({ cast: true })
			wake()
		},
		setOpen(value: boolean): void {
			if (value === open) return
			open = value
			wake()
		},
		destroy,
	}
}
