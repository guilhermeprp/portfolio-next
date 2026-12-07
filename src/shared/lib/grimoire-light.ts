// Ponte entre o feitiço do grimório e a névoa do hero: o grimório publica o brilho crimson do feitiço (centro e raio
// do livro em pixels da viewport, intensidade de 0 a 1) e a névoa lê o valor no próprio laço de desenho. Nenhum lado
// conhece o outro, e nada passa pelo React. Com intensidade zero, a névoa não faz nada.

export type GrimoireLight = { x: number; y: number; radius: number; power: number }

const current: GrimoireLight = { x: 0, y: 0, radius: 0, power: 0 }

export function publishGrimoireLight(light: GrimoireLight): void {
	Object.assign(current, light)
}

export function readGrimoireLight(): Readonly<GrimoireLight> {
	return current
}
