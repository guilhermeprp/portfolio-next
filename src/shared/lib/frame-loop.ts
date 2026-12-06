// Um quadro longo (aba voltando, aparelho lento) não pode dar um salto na animação.
const MAX_DT = 0.1

export type FrameLoop = {
	setEnabled(value: boolean): void
	// O worker avisou que desenhou o quadro enviado: o próximo pode sair.
	done(): void
	destroy(): void
}

// Laço de quadros que só corre com o elemento na tela, a aba visível e `enabled` ligado. Um quadro em voo por vez:
// `frame` só é chamado de novo depois de `done()`, para uma GPU lenta não acumular fila no worker. O `dt` (em
// segundos, limitado) é o tempo real desde o último quadro enviado, somando os rAF pulados.
export function createFrameLoop(target: Element, frame: (dt: number) => void): FrameLoop {
	let frameId = 0
	let last = 0
	let owed = 0
	let inFlight = false
	let enabled = false
	let visible = true

	const tick = (now: number) => {
		frameId = requestAnimationFrame(tick)
		owed += last ? (now - last) / 1000 : 0
		last = now
		if (inFlight) return
		inFlight = true
		const dt = Math.min(owed, MAX_DT)
		owed = 0
		frame(dt)
	}
	const play = () => {
		if (frameId || !enabled || !visible || document.hidden) return
		last = 0
		owed = 0
		// Um aviso perdido (worker reiniciado, contexto perdido) não pode travar o laço para sempre.
		inFlight = false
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
		done(): void {
			inFlight = false
		},
		destroy(): void {
			pause()
			viewObserver.disconnect()
			document.removeEventListener('visibilitychange', onVisibility)
		},
	}
}
