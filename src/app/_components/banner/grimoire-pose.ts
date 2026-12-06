// Pose do grimório entre fechado (0) e aberto (1): capa, lombada, posição e giro do livro e distância da câmera.
// Fica fora do worker para o mesmo cálculo servir a qualquer quadro (o worker só soma a inclinação do ponteiro).
import { GRIMOIRE_BOOK, GRIMOIRE_CAMERA, GRIMOIRE_SPINE_BULGE, GRIMOIRE_YAW } from './grimoire-frame'
import { COVER_Z, type GrimoireModel } from './grimoire-model'

// Aberto: o livro desliza até a dobradiça ficar no centro, quase não gira e deita, visto de uns 60° de elevação
// (quase de cima, para as páginas e as folhas virando dominarem a vista, mas com perspectiva e a grossura das pilhas
// à mostra). A câmera fica perto o bastante para o livro encher a caixa, com folga para as folhas no ar e o tremor.
const OPEN_SLIDE = GRIMOIRE_BOOK.width / 2 - GRIMOIRE_SPINE_BULGE
const OPEN_YAW = 0.03
const OPEN_PITCH = -0.5
const OPEN_DISTANCE = 6
const MID_BACKOFF = 1.6
// Altura da lombada aberta, em fração da fechada: só a grossura da capa (ela some dentro da borda da capa).
const SPINE_FLAT = 1 - (COVER_Z.closed - COVER_Z.open) / GRIMOIRE_BOOK.depth

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smoothstep = (a: number, b: number, x: number) => {
	const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
	return t * t * (3 - 2 * t)
}

// Aplica a pose `p` (0 a 1) e devolve a distância da câmera.
export function poseGrimoire(model: GrimoireModel, p: number): number {
	// A capa gira na dobradiça e, já do lado de fora do miolo (passou de 90°), desce até o nível da contracapa. A
	// lombada vai junto: a aresta de cima dela acompanha a dobradiça (ela se achata para baixo), então nunca se
	// separa da capa; aberta, fica achatada dentro da borda da capa.
	const drop = smoothstep(0.5, 1, p)
	model.cover.position.z = mix(COVER_Z.closed, COVER_Z.open, drop)
	model.cover.rotation.y = -Math.PI * p
	model.spine.scale.z = mix(1, SPINE_FLAT, drop)
	model.root.position.x = OPEN_SLIDE * p
	model.root.rotation.x = OPEN_PITCH * p
	model.root.rotation.y = mix(GRIMOIRE_YAW, OPEN_YAW, p)
	// No meio do caminho a capa fica em pé, mais alta que o livro: a câmera recua um pouco mais para ela caber.
	return mix(GRIMOIRE_CAMERA.distance, OPEN_DISTANCE, p) + MID_BACKOFF * Math.sin(Math.PI * p)
}
