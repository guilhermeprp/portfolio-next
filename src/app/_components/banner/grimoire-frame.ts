// Enquadramento do grimório, compartilhado entre a câmera (worker) e o teste de acerto do ponteiro (thread principal).
// O hover não usa raycast: basta saber onde o livro fechado cai dentro da caixa quadrada, e isso sai destas medidas.

// Câmera em perspectiva olhando a origem pelo eixo Z.
export const GRIMOIRE_CAMERA = { fov: 30, distance: 5.6 } as const

// Proporções da referência: capa 1,42 × 2, lombada grossa que avança um pouco para fora das capas.
export const GRIMOIRE_COVER_WIDTH = 1.42
export const GRIMOIRE_SPINE_BULGE = 0.07
export const GRIMOIRE_BOOK = {
	width: GRIMOIRE_COVER_WIDTH + GRIMOIRE_SPINE_BULGE,
	height: 2,
	depth: 0.55,
} as const

// Pose de repouso: um leve giro mostra a lombada, como na referência.
export const GRIMOIRE_YAW = 0.22

// Quanto as argolas passam da borda da frente.
const RINGS = 0.16

// Projeta um ponto da cena (já girado) em frações da caixa (0 a 1, origem no canto de cima à esquerda).
function project(x: number, y: number, z: number): [number, number] {
	const scale = 1 / ((GRIMOIRE_CAMERA.distance - z) * Math.tan((GRIMOIRE_CAMERA.fov * Math.PI) / 360))
	return [0.5 + 0.5 * x * scale, 0.5 - 0.5 * y * scale]
}

// Retângulo que contém o livro fechado na pose de repouso: os 8 cantos da caixa do livro, girados e projetados.
export const GRIMOIRE_BOOK_RECT = (() => {
	const { width, height, depth } = GRIMOIRE_BOOK
	const cos = Math.cos(GRIMOIRE_YAW)
	const sin = Math.sin(GRIMOIRE_YAW)
	const xs: number[] = []
	const ys: number[] = []
	for (const x of [-width / 2, width / 2 + RINGS])
		for (const y of [-height / 2, height / 2])
			for (const z of [-depth / 2, depth / 2]) {
				const [nx, ny] = project(x * cos + z * sin, y, -x * sin + z * cos)
				xs.push(nx)
				ys.push(ny)
			}
	return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
})()

// `nx` e `ny` em frações da caixa.
export function isOverBook(nx: number, ny: number): boolean {
	const { left, right, top, bottom } = GRIMOIRE_BOOK_RECT
	return nx >= left && nx <= right && ny >= top && ny <= bottom
}
