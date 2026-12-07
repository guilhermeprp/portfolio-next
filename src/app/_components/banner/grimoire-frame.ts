// Enquadramento e medidas do grimório, compartilhados entre a câmera (worker), o modelo e a pose.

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
