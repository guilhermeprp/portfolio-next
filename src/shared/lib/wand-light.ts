// Ponte entre o feitiço da varinha (o título do hero) e quem quiser reagir à luz dele, como um fundo animado.
// O feitiço publica e não sabe quem escuta. Sem ouvintes, publicar não custa nada: o feitiço nem mede a posição.
// Nada passa pelo React: os ouvintes guardam o valor e o usam no próprio laço de desenho.

export type WandLight =
	// Ponta da faísca durante o gesto, em pixels da viewport, a cada quadro. `power` cai de 1 a 0 quando a fita apaga.
	| { kind: 'spark'; x: number; y: number; power: number }
	// A faísca pousou e virou a estrela. Ela é filha da letra e se move com o título (zoom de entrada, saída do hero),
	// então quem escuta mede o elemento quando precisar.
	| { kind: 'star'; el: HTMLElement }
	// O feitiço foi desfeito (desmontagem): sem luz.
	| { kind: 'off' }

type Listener = (light: WandLight) => void

const listeners = new Set<Listener>()
// Só o estado que dura (estrela ou nada): quem chega depois do pouso recebe a estrela ao se inscrever.
let lasting: WandLight = { kind: 'off' }

export const hasWandLightListeners = (): boolean => listeners.size > 0

export function publishWandLight(light: WandLight): void {
	if (light.kind !== 'spark') lasting = light
	listeners.forEach((listener) => listener(light))
}

export function subscribeWandLight(listener: Listener): () => void {
	listeners.add(listener)
	if (lasting.kind === 'star') listener(lasting)
	return () => {
		listeners.delete(listener)
	}
}
