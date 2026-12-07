// Desenha a névoa num OffscreenCanvas, fora da thread principal. O WebGL faz chamadas que esperam a GPU (criar o
// contexto, compilar o shader): aqui essa espera não trava a página. A thread principal manda o tamanho e, a cada
// quadro, os uniforms; este worker só compila, escreve os uniforms e desenha.
import { mistFragment } from './mist-shader'

const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`

type Setter = (gl: WebGLRenderingContext, at: WebGLUniformLocation | null, value: Float32List) => void
const vec1: Setter = (gl, at, value) => gl.uniform1fv(at, value)
const vec2: Setter = (gl, at, value) => gl.uniform2fv(at, value)
const vec3: Setter = (gl, at, value) => gl.uniform3fv(at, value)
const vec4: Setter = (gl, at, value) => gl.uniform4fv(at, value)

// Os uniforms do shader e como escrever cada um (uLights é um array de vec3).
const UNIFORMS = {
	uRes: vec2,
	uTime: vec1,
	uCursor: vec3,
	uRipple: vec4,
	uVeil: vec4,
	uAppear: vec1,
	uLights: vec3,
	uLightR: vec1,
	uBook: vec4,
}
type UniformName = keyof typeof UNIFORMS
const UNIFORM_NAMES = Object.keys(UNIFORMS) as UniformName[]

export type MistFrame = Record<UniformName, Float32List>
export type ToMistWorker =
	{ canvas: OffscreenCanvas; lights: number } | { size: [number, number] } | { frame: MistFrame }
// Depois de `lost`, `ready` chega de novo quando o navegador devolve o contexto. `frame`: o quadro pedido foi
// desenhado (ou descartado, sem contexto) e o próximo pode vir.
export type FromMistWorker = 'ready' | 'failed' | 'lost' | 'frame'

type Locations = Record<UniformName, WebGLUniformLocation | null>

// O tsconfig usa os tipos do DOM; do escopo do worker só precisamos destes dois.
const scope = self as unknown as {
	postMessage: (message: FromMistWorker) => void
	onmessage: ((event: MessageEvent<ToMistWorker>) => void) | null
}
let canvas: OffscreenCanvas
let fragment = ''
let gl: WebGLRenderingContext | null = null
let locations: Locations | null = null

const reply = (message: FromMistWorker) => scope.postMessage(message)

function compile(context: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
	const shader = context.createShader(type)
	if (!shader) return null
	context.shaderSource(shader, source)
	context.compileShader(shader)
	return shader
}

function link(context: WebGLRenderingContext): Locations | null {
	const vs = compile(context, context.VERTEX_SHADER, VERTEX)
	const fs = compile(context, context.FRAGMENT_SHADER, fragment)
	const program = context.createProgram()
	if (!vs || !fs || !program) return null
	context.attachShader(program, vs)
	context.attachShader(program, fs)
	context.bindAttribLocation(program, 0, 'a')
	context.linkProgram(program)
	if (!context.getProgramParameter(program, context.LINK_STATUS)) {
		console.warn(context.getProgramInfoLog(program))
		return null
	}
	context.useProgram(program)
	// Um triângulo que cobre a tela toda.
	context.bindBuffer(context.ARRAY_BUFFER, context.createBuffer())
	context.bufferData(context.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), context.STATIC_DRAW)
	context.enableVertexAttribArray(0)
	context.vertexAttribPointer(0, 2, context.FLOAT, false, 0, 0)
	return Object.fromEntries(
		UNIFORM_NAMES.map((name) => [name, context.getUniformLocation(program, name)]),
	) as Locations
}

function start(): void {
	locations = gl && link(gl)
	reply(locations ? 'ready' : 'failed')
}

function init(offscreen: OffscreenCanvas, lights: number): void {
	canvas = offscreen
	fragment = mistFragment(lights)
	gl = canvas.getContext('webgl', {
		alpha: true,
		antialias: false,
		depth: false,
		stencil: false,
		premultipliedAlpha: true,
		powerPreference: 'low-power',
		// Sem GPU de verdade (aparelho sem aceleração, GPU bloqueada), o navegador desenharia na CPU: nesse caso não há
		// contexto e fica o fundo estático.
		failIfMajorPerformanceCaveat: true,
	})
	if (!gl) return reply('failed')
	// Contexto perdido (GPU reiniciada, muitas abas): para de desenhar e espera o navegador devolver o contexto.
	canvas.addEventListener('webglcontextlost', (event) => {
		event.preventDefault()
		locations = null
		reply('lost')
	})
	canvas.addEventListener('webglcontextrestored', start)
	start()
}

function resize([width, height]: [number, number]): void {
	canvas.width = width
	canvas.height = height
	gl?.viewport(0, 0, width, height)
}

// O quadro desenhado aqui é apresentado quando esta tarefa termina (commit implícito do OffscreenCanvas).
function draw(frame: MistFrame): void {
	if (!gl || !locations) return
	for (const name of UNIFORM_NAMES) UNIFORMS[name](gl, locations[name], frame[name])
	gl.drawArrays(gl.TRIANGLES, 0, 3)
}

scope.onmessage = ({ data }) => {
	if ('canvas' in data) init(data.canvas, data.lights)
	else if ('size' in data) resize(data.size)
	else {
		draw(data.frame)
		reply('frame')
	}
}
