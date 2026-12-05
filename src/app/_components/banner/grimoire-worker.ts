// Desenha o grimório num OffscreenCanvas, fora da thread principal, como a névoa (mist-worker.ts): criar o contexto e
// compilar os shaders do three esperam a GPU, e aqui essa espera não trava a página. A thread principal manda o tamanho
// e, a cada quadro, o `dt`, se o livro está aberto e o ponteiro; molas, estado e render ficam aqui.
// O livro ainda não abre (a dobradiça entra depois): fechado, ele só se inclina seguindo o ponteiro.
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { createSpring } from '@/shared/lib/spring'
import { GRIMOIRE_CAMERA, GRIMOIRE_YAW } from './grimoire-frame'
import { buildGrimoire, type GrimoireModel, lightGrimoire } from './grimoire-model'
import { createGrimoireTextures } from './grimoire-textures'

export type GrimoireFrame = { dt: number; open: boolean; pointer: [number, number]; seq: number }
export type ToGrimoireWorker =
	| { canvas: OffscreenCanvas; size: [number, number]; textureSize: number }
	| { size: [number, number] }
	| { frame: GrimoireFrame }
// `drawn`: o primeiro quadro está no canvas (de novo depois de `lost`). `idle`: tudo parou no quadro `seq`.
export type FromGrimoireWorker = 'drawn' | 'failed' | 'lost' | { idle: number }

// O tsconfig usa os tipos do DOM; do escopo do worker só precisamos destes dois.
const scope = self as unknown as {
	postMessage: (message: FromGrimoireWorker) => void
	onmessage: ((event: MessageEvent<ToGrimoireWorker>) => void) | null
}

// Inclinação máxima seguindo o ponteiro, em radianos (cerca de 8°).
const TILT = 0.14
const TILT_SPRING = { stiffness: 90, damping: 20, mass: 1 }

let renderer: WebGLRenderer | null = null
let model: GrimoireModel | null = null
let lost = false
const scene = new Scene()
const camera = new PerspectiveCamera(GRIMOIRE_CAMERA.fov, 1, 0.1, 50)
const tiltX = createSpring(TILT_SPRING)
const tiltY = createSpring(TILT_SPRING)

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

function init(canvas: OffscreenCanvas, size: [number, number], textureSize: number): void {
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

// O quadro desenhado aqui é apresentado quando esta tarefa termina (commit implícito do OffscreenCanvas).
function step({ dt, pointer, seq }: GrimoireFrame): void {
	if (!renderer || !model || lost) return
	const ms = dt * 1000
	tiltX.set(pointer[1] * TILT)
	tiltY.set(pointer[0] * TILT)
	const moving = [tiltX.step(ms), tiltY.step(ms)].some(Boolean)
	model.root.rotation.x = tiltX.value
	model.root.rotation.y = GRIMOIRE_YAW + tiltY.value
	render()
	if (!moving) reply({ idle: seq })
}

scope.onmessage = ({ data }) => {
	if ('canvas' in data) init(data.canvas, data.size, data.textureSize)
	else if ('size' in data) resize(data.size)
	else step(data.frame)
}
