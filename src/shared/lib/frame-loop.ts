// Um quadro longo (aba voltando, aparelho lento) não pode dar um salto na animação.
const MAX_DT = 0.05

export type FrameLoop = {
	setEnabled(value: boolean): void
	destroy(): void
}

// Laço de quadros que só corre com o elemento na tela, a aba visível e `enabled` ligado. `frame` recebe o `dt` em
// segundos, já limitado.
export function createFrameLoop(target: Element, frame: (dt: number) => void): FrameLoop {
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
