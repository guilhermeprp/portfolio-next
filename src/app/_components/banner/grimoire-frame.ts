// Enquadramento do grimório, compartilhado entre a câmera (worker) e o teste de acerto do ponteiro (thread principal).
// O hover não usa raycast: basta saber onde o livro fechado cai dentro da caixa quadrada, e isso sai destas medidas.

// Câmera em perspectiva olhando a origem pelo eixo Z.
export const GRIMOIRE_CAMERA = { fov: 30, distance: 6 } as const

// Livro fechado, de frente, em unidades da cena.
export const GRIMOIRE_BOOK = { width: 1.5, height: 2, depth: 0.4 } as const

// Altura visível no plano do livro (a caixa é quadrada, então a largura visível é a mesma).
const VISIBLE = 2 * GRIMOIRE_CAMERA.distance * Math.tan((GRIMOIRE_CAMERA.fov * Math.PI) / 360)

// Retângulo do livro fechado em frações da caixa (0 a 1, origem no canto de cima à esquerda).
export const GRIMOIRE_BOOK_RECT = {
	left: 0.5 - GRIMOIRE_BOOK.width / VISIBLE / 2,
	right: 0.5 + GRIMOIRE_BOOK.width / VISIBLE / 2,
	top: 0.5 - GRIMOIRE_BOOK.height / VISIBLE / 2,
	bottom: 0.5 + GRIMOIRE_BOOK.height / VISIBLE / 2,
} as const

// `nx` e `ny` em frações da caixa.
export function isOverBook(nx: number, ny: number): boolean {
	const { left, right, top, bottom } = GRIMOIRE_BOOK_RECT
	return nx >= left && nx <= right && ny >= top && ny <= bottom
}
