// Desenha o grimório num OffscreenCanvas, fora da thread principal, como a névoa (mist-worker.ts): criar o contexto e
// compilar os shaders do three esperam a GPU, e aqui essa espera não trava a página. A thread principal manda o tamanho
// e, a cada quadro, o `dt`, se o livro está aberto e o ponteiro; molas, estado e render ficam aqui.
// O livro abre e fecha por uma mola de progresso (0 fechado, 1 aberto): a capa gira na dobradiça até -π, o livro
// desliza para a página aberta ficar no centro e a câmera recua para ela caber na caixa. Com `still` (reduced-motion),
// tudo pula direto para o fim, sem inclinação: um quadro parado.
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { createSpring } from '@/shared/lib/spring'
import { GRIMOIRE_BOOK, GRIMOIRE_CAMERA, GRIMOIRE_SPINE_BULGE, GRIMOIRE_YAW } from './grimoire-frame'
import { buildGrimoire, COVER_Z, type GrimoireModel, lightGrimoire } from './grimoire-model'
import { createGrimoireTextures } from './grimoire-textures'

export type GrimoireFrame = { dt: number; open: boolean; pointer: [number, number]; seq: number }
export type ToGrimoireWorker =
	| { canvas: OffscreenCanvas; size: [number, number]; textureSize: number; still: boolean; open: boolean }
	| { size: [number, number] }
	| { frame: GrimoireFrame }
// `drawn`: o primeiro quadro está no canvas (de novo depois de `lost`). `{ frame }`: o quadro `frame` (seq) foi
// desenhado e o próximo pode vir; `idle`: com ele, tudo parou.
export type FromGrimoireWorker = 'drawn' | 'failed' | 'lost' | { frame: number; idle: boolean }

// O tsconfig usa os tipos do DOM; do escopo do worker só precisamos destes dois.
const scope = self as unknown as {
	postMessage: (message: FromGrimoireWorker) => void
	onmessage: ((event: MessageEvent<ToGrimoireWorker>) => void) | null
}

// Inclinação máxima seguindo o ponteiro, em radianos (cerca de 8°).
const TILT = 0.14
const TILT_SPRING = { stiffness: 90, damping: 20, mass: 1 }
// Abrir leva cerca de 1 s, sem passar do ponto (a capa não atravessa a mesa).
const OPEN_SPRING = { stiffness: 40, damping: 13, mass: 1 }
// Aberto: o livro desliza até a dobradiça ficar no centro, gira menos e a câmera recua até as duas páginas caberem.
const OPEN_SLIDE = GRIMOIRE_BOOK.width / 2 - GRIMOIRE_SPINE_BULGE
const OPEN_YAW = 0.06
// Aberto, o livro deita: visto de uns 35° de elevação, não de cima.
const OPEN_PITCH = -0.96
const OPEN_DISTANCE = 6.4

type Phase = 'closed' | 'opening' | 'open' | 'closing'

let renderer: WebGLRenderer | null = null
let model: GrimoireModel | null = null
let lost = false
let still = false
let phase: Phase = 'closed'
const scene = new Scene()
const camera = new PerspectiveCamera(GRIMOIRE_CAMERA.fov, 1, 0.1, 50)
const tiltX = createSpring(TILT_SPRING)
const tiltY = createSpring(TILT_SPRING)
const progress = createSpring(OPEN_SPRING)

const reply = (message: FromGrimoireWorker) => scope.postMessage(message)

function buildScene(webgl: WebGLRenderer, textureSize: number): void {
	camera.position.set(0, 0, GRIMOIRE_CAMERA.distance)
	camera.lookAt(0, 0, 0)
	model = buildGrimoire(createGrimoireTextures(textureSize))
	model.root.rotation.y = GRIMOIRE_YAW
	scene.add(model.root)
	lightGrimoire(scene, webgl)
}

function render(): void {
	if (renderer && !lost) renderer.render(scene, camera)
}

function resize([width, height]: [number, number]): void {
	if (!renderer) return
	renderer.setSize(width, height, false)
	camera.aspect = width / Math.max(height, 1)
	camera.updateProjectionMatrix()
	render()
}

type Init = Extract<ToGrimoireWorker, { canvas: OffscreenCanvas }>

function init({ canvas, size, textureSize, still: reduced, open }: Init): void {
	still = reduced
	// Sonda antes do three: sem WebGL2 com GPU de verdade, o three logaria erro no console. Assim fica o pôster, em silêncio.
	const context = canvas.getContext('webgl2', {
		alpha: true,
		antialias: true,
		premultipliedAlpha: true,
		powerPreference: 'low-power',
		failIfMajorPerformanceCaveat: true,
	})
	if (!context) return reply('failed')
	renderer = new WebGLRenderer({ canvas, context })
	renderer.setPixelRatio(1)
	renderer.setClearColor(0x000000, 0)
	buildScene(renderer, textureSize)
	if (still && open) progress.jump(1)
	if (model) pose(model)
	// Contexto perdido (GPU reiniciada, muitas abas): para de desenhar e volta ao pôster até o navegador devolver o
	// contexto. O three recria os próprios recursos no `restored`; aqui só redesenhamos.
	canvas.addEventListener('webglcontextlost', (event) => {
		event.preventDefault()
		lost = true
		reply('lost')
	})
	canvas.addEventListener('webglcontextrestored', () => {
		lost = false
		render()
		reply('drawn')
	})
	resize(size)
	reply('drawn')
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

// Fase do livro a partir do alvo e da mola: a folheação só roda em 'open'.
function nextPhase(open: boolean, turning: boolean): Phase {
	if (turning) return open ? 'opening' : 'closing'
	return open ? 'open' : 'closed'
}

const smoothstep = (a: number, b: number, x: number) => {
	const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
	return t * t * (3 - 2 * t)
}

function pose(model: GrimoireModel): void {
	// A mola pode passar um fio do alvo; a capa não.
	const p = Math.min(Math.max(progress.value, 0), 1)
	// A capa gira na dobradiça e, já do lado de fora (passou de 90°), desce até o nível da contracapa; a lombada
	// deita por baixo dela.
	model.cover.rotation.y = -Math.PI * p
	model.cover.position.z = mix(COVER_Z.closed, COVER_Z.open, smoothstep(0.5, 1, p))
	model.spine.rotation.y = (-Math.PI / 2) * smoothstep(0.3, 0.9, p)
	model.root.position.x = OPEN_SLIDE * p
	model.root.rotation.x = OPEN_PITCH * p + tiltX.value
	model.root.rotation.y = mix(GRIMOIRE_YAW, OPEN_YAW, p) + tiltY.value
	camera.position.z = mix(GRIMOIRE_CAMERA.distance, OPEN_DISTANCE, p)
}

// O quadro desenhado aqui é apresentado quando esta tarefa termina (commit implícito do OffscreenCanvas).
function step({ dt, open, pointer, seq }: GrimoireFrame): void {
	// Sem contexto, o quadro é descartado, mas o aviso sai do mesmo jeito: a thread principal não fica esperando.
	if (!renderer || !model || lost) return reply({ frame: seq, idle: false })
	const ms = dt * 1000
	let tilting = false
	// Folheia só aberto e parado; ao fechar, as folhas no ar terminam no dobro da velocidade e só então a capa fecha.
	const leafing = !still && open && phase === 'open'
	const flying = model.leaves.step(dt, leafing, !open)
	const target = open || flying ? 1 : 0
	if (still) progress.jump(target)
	else {
		tiltX.set(pointer[1] * TILT)
		tiltY.set(pointer[0] * TILT)
		progress.set(target)
		tilting = [tiltX.step(ms), tiltY.step(ms)].some(Boolean)
		progress.step(ms)
	}
	phase = nextPhase(target === 1, progress.value !== target)
	pose(model)
	render()
	// Aberto e com animação, o livro folheia sem parar (o laço pausa fora da tela e com a aba oculta).
	const settled = phase === 'closed' || (phase === 'open' && (still || !open) && !flying)
	reply({ frame: seq, idle: settled && !tilting })
}

scope.onmessage = ({ data }) => {
	if ('canvas' in data) init(data)
	else if ('size' in data) resize(data.size)
	else step(data.frame)
}
