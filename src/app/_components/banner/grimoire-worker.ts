// Desenha o grimório num OffscreenCanvas, fora da thread principal, como a névoa (mist-worker.ts): criar o contexto e
// compilar os shaders do three esperam a GPU, e aqui essa espera não trava a página. A thread principal manda o tamanho
// e, a cada quadro, o `dt`, se o livro está aberto e o ponteiro; molas, estado e render ficam aqui.
// Esqueleto: um cubo provisório que gira enquanto está aberto (o modelo do livro vem depois).
import {
	AmbientLight,
	BoxGeometry,
	Color,
	DirectionalLight,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	WebGLRenderer,
} from 'three'
import { createSpring } from '@/shared/lib/spring'
import { GRIMOIRE_BOOK, GRIMOIRE_CAMERA } from './grimoire-frame'

export type GrimoireFrame = { dt: number; open: boolean; pointer: [number, number]; seq: number }
export type ToGrimoireWorker =
	{ canvas: OffscreenCanvas; size: [number, number] } | { size: [number, number] } | { frame: GrimoireFrame }
// `drawn`: o primeiro quadro está no canvas (de novo depois de `lost`). `idle`: tudo parou no quadro `seq`.
export type FromGrimoireWorker = 'drawn' | 'failed' | 'lost' | { idle: number }

// O tsconfig usa os tipos do DOM; do escopo do worker só precisamos destes dois.
const scope = self as unknown as {
	postMessage: (message: FromGrimoireWorker) => void
	onmessage: ((event: MessageEvent<ToGrimoireWorker>) => void) | null
}

// Inclinação máxima seguindo o ponteiro, em radianos (cerca de 8°).
const TILT = 0.14
// Voltas por segundo do cubo aberto.
const SPIN = 0.35
const SPIN_SPRING = { stiffness: 60, damping: 18, mass: 1 }
const TILT_SPRING = { stiffness: 90, damping: 20, mass: 1 }

let renderer: WebGLRenderer | null = null
let lost = false
const scene = new Scene()
const camera = new PerspectiveCamera(GRIMOIRE_CAMERA.fov, 1, 0.1, 50)
const cube = new Mesh(
	new BoxGeometry(GRIMOIRE_BOOK.width, GRIMOIRE_BOOK.height, GRIMOIRE_BOOK.depth),
	new MeshStandardMaterial({
		color: new Color('#1a0a0e'),
		roughness: 0.7,
		emissive: '#ff003c',
		emissiveIntensity: 0.08,
	}),
)
const spin = createSpring(SPIN_SPRING)
const tiltX = createSpring(TILT_SPRING)
const tiltY = createSpring(TILT_SPRING)

const reply = (message: FromGrimoireWorker) => scope.postMessage(message)

function buildScene(): void {
	camera.position.set(0, 0, GRIMOIRE_CAMERA.distance)
	camera.lookAt(0, 0, 0)
	scene.add(cube)
	scene.add(new AmbientLight('#ffffff', 0.6))
	const key = new DirectionalLight('#f3f5f9', 2.2)
	key.position.set(-3, 4, 5)
	scene.add(key)
	const rim = new DirectionalLight('#ff003c', 1.2)
	rim.position.set(3, -1, -4)
	scene.add(rim)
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

function init(canvas: OffscreenCanvas, size: [number, number]): void {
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
	buildScene()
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
function step({ dt, open, pointer, seq }: GrimoireFrame): void {
	if (!renderer || lost) return
	const ms = dt * 1000
	spin.set(open ? 1 : 0)
	tiltX.set(pointer[1] * TILT)
	tiltY.set(pointer[0] * TILT)
	const moving = [spin.step(ms), tiltX.step(ms), tiltY.step(ms)].some(Boolean)
	cube.rotation.y += spin.value * SPIN * Math.PI * 2 * dt
	cube.rotation.x = tiltX.value
	cube.rotation.z = -tiltY.value * 0.3
	render()
	if (!moving && spin.value === 0) reply({ idle: seq })
}

scope.onmessage = ({ data }) => {
	if ('canvas' in data) init(data.canvas, data.size)
	else if ('size' in data) resize(data.size)
	else step(data.frame)
}
