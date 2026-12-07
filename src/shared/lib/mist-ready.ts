// Ponte entre a névoa do hero e o feitiço da varinha: a faísca espera a névoa ficar pronta, para não começar o gesto
// com o fundo ainda vazio. A névoa publica; o feitiço não sabe quem ela é e só pergunta "já posso começar?".
// Nada passa pelo React.

// 'pending': ainda não se sabe. 'ready': o primeiro quadro já foi desenhado. 'none': a névoa não virá (fundo estático).
type MistState = 'pending' | 'ready' | 'none'

type Listener = () => void

const listeners = new Set<Listener>()
let state: MistState = 'pending'

export function publishMist(next: Exclude<MistState, 'pending'>): void {
	state = next
	listeners.forEach((listener) => listener())
}

// Chama `proceed` quando a névoa ficar pronta, quando se souber que ela não virá ou depois de `maxMs`, o que vier
// primeiro. Se isso já for sabido, chama na hora, sem atraso. Devolve o cancelamento.
export function whenMistSettled(maxMs: number, proceed: () => void): () => void {
	if (state !== 'pending') {
		proceed()
		return () => {}
	}
	const finish = () => {
		cancel()
		proceed()
	}
	const timer = setTimeout(finish, maxMs)
	const listener = () => finish()
	const cancel = () => {
		clearTimeout(timer)
		listeners.delete(listener)
	}
	listeners.add(listener)
	return cancel
}
