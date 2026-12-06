// Desenha o grimório num OffscreenCanvas, fora da thread principal, como a névoa (mist-worker.ts): criar o contexto e
// compilar os shaders do three esperam a GPU, e aqui essa espera não trava a página. A thread principal manda o tamanho
// e, a cada quadro, o `dt`, se o livro está aberto e o ponteiro; molas, estado e render ficam aqui.
// Com animação, o livro só abre pelo feitiço (`cast`, um clique): o roteiro de grimoire-spell.ts leva a pose de 0
// (fechado) a 1 (aberto) e de volta, e comanda as folhas, os efeitos (grimoire-spell-fx.ts) e o tremor. Com `still`
// (reduced-motion), `open` pula direto para a pose pedida, sem inclinação, folhas nem efeitos: um quadro parado.
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { createSpring } from '@/shared/lib/spring'
import { GRIMOIRE_CAMERA, GRIMOIRE_YAW } from './grimoire-frame'
import { buildGrimoire, type GrimoireModel, lightGrimoire } from './grimoire-model'
import { poseGrimoire, shakeGrimoire } from './grimoire-pose'
import { createGrimoireSleep, type GrimoireSleep } from './grimoire-sleep'
import { createSpell } from './grimoire-spell'
import { createGrimoireTextures } from './grimoire-textures'

// `hover`: o mouse está sobre a caixa (o livro desperta).
export type GrimoireFrame = {
	dt: number
	open: boolean
	hover: boolean
	pointer: [number, number]
	seq: number
}
export type ToGrimoireWorker =
	| { canvas: OffscreenCanvas; size: [number, number]; textureSize: number; still: boolean; open: boolean }
	| { size: [number, number] }
	| { frame: GrimoireFrame }
	| { cast: true }
// `drawn`: o primeiro quadro está no canvas (de novo depois de `lost`). `spelled`: o feitiço terminou e o livro
// fechou. `{ frame }`: o quadro `frame` (seq) foi desenhado e o próximo pode vir; `idle`: com ele, tudo parou;
// `glow`: brilho do feitiço (0 a 1) para a névoa atrás do livro.
export type FromGrimoireWorker =
	'drawn' | 'failed' | 'lost' | 'spelled' | { frame: number; idle: boolean; glow: number }

// O tsconfig usa os tipos do DOM; do escopo do worker só precisamos destes dois.
const scope = self as unknown as {
	postMessage: (message: FromGrimoireWorker) => void
	onmessage: ((event: MessageEvent<ToGrimoireWorker>) => void) | null
}

// Inclinação máxima seguindo o ponteiro, em radianos (cerca de 8°).
const TILT = 0.14
const TILT_SPRING = { stiffness: 90, damping: 20, mass: 1 }
// O brilho na névoa segue o clarão, chega ao pico na batida da capa e decai em cerca de 0,6 s (três constantes).
const GLOW_FADE = 0.2
// Brasas do hover: crescem em 0,4 s e param em 0,2 s quando o mouse sai.
const HOVER_RISE = 0.4
const HOVER_FALL = 0.2

let renderer: WebGLRenderer | null = null
let model: GrimoireModel | null = null
let sleep: GrimoireSleep | null = null
let lost = false
let still = false
// Pose do livro (0 fechado, 1 aberto).
let opened = 0
const scene = new Scene()
const camera = new PerspectiveCamera(GRIMOIRE_CAMERA.fov, 1, 0.1, 50)
const tiltX = createSpring(TILT_SPRING)
const tiltY = createSpring(TILT_SPRING)
const spell = createSpell()
const cameraInBook = new Vector3()
let glow = 0
let hovering = 0

const reply = (message: FromGrimoireWorker) => scope.postMessage(message)

function buildScene(webgl: WebGLRenderer, textureSize: number): void {
	camera.position.set(0, 0, GRIMOIRE_CAMERA.distance)
	camera.lookAt(0, 0, 0)
	model = buildGrimoire(createGrimoireTextures(textureSize))
	model.root.rotation.y = GRIMOIRE_YAW
	scene.add(model.root)
	lightGrimoire(scene, webgl)
	sleep = createGrimoireSleep(scene, webgl)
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
	if (still && open) opened = 1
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

function pose(model: GrimoireModel, shake = 0): void {
	camera.position.z = poseGrimoire(model, opened)
	model.root.rotation.x += tiltX.value
	model.root.rotation.y += tiltY.value
	shakeGrimoire(model, shake)
}

// Câmera nas coordenadas do livro, para os raios virarem para ela.
function locateCamera(model: GrimoireModel): Vector3 {
	model.root.updateMatrixWorld()
	return model.root.worldToLocal(cameraInBook.copy(camera.position))
}

// O quadro desenhado aqui é apresentado quando esta tarefa termina (commit implícito do OffscreenCanvas).
function step({ dt, open, hover, pointer, seq }: GrimoireFrame): void {
	// Sem contexto, o quadro é descartado, mas o aviso sai do mesmo jeito: a thread principal não fica esperando.
	if (!renderer || !model || lost) return reply({ frame: seq, idle: false, glow: 0 })
	if (still) {
		opened = open ? 1 : 0
		// Reduced-motion: aberto é acordado, fechado adormece, sem transição.
		sleep?.step(0, open, true)
		pose(model)
		render()
		return reply({ frame: seq, idle: true, glow: 0 })
	}
	const ms = dt * 1000
	tiltX.set(pointer[1] * TILT)
	tiltY.set(pointer[0] * TILT)
	const tilting = [tiltX.step(ms), tiltY.step(ms)].some(Boolean)
	const casting = spell.active
	const state = spell.step(dt, model.leaves.flying)
	const flying = model.leaves.step(dt, state.leaves)
	opened = state.open
	pose(model, state.shake)
	// Só com o livro fechado e parado: no feitiço, as brasas são as dele.
	const hoverTarget = hover && !spell.active
	hovering = hoverTarget ? Math.min(hovering + dt / HOVER_RISE, 1) : Math.max(hovering - dt / HOVER_FALL, 0)
	const glowing = model.effects.step(dt, state, locateCamera(model), hovering)
	const waking = sleep?.step(dt, hover || spell.active) ?? false
	glow = state.burst ? 1 : Math.max(state.flash, glow * Math.exp(-dt / GLOW_FADE))
	if (glow < 0.005) glow = 0
	render()
	if (casting && !spell.active) reply('spelled')
	const settled = !spell.active && !flying && !glowing && !glow && !hovering && !waking && !tilting
	reply({ frame: seq, idle: settled, glow })
}

// Um clique durante o feitiço não recomeça nada: a thread principal já o ignora (aria-busy). Cada feitiço abre o
// livro de novo na primeira página.
function cast(): void {
	if (still || spell.active) return
	model?.leaves.restart()
	spell.start()
}

scope.onmessage = ({ data }) => {
	if ('canvas' in data) init(data)
	else if ('size' in data) resize(data.size)
	else if ('cast' in data) cast()
	else step(data.frame)
}
