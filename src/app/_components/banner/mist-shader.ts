// Shader da névoa arcana: fumaça de fBm 2D com domain warping em dois níveis (o ruído deforma o próprio ruído),
// iluminada por uma segunda amostra deslocada na direção da luz (a diferença dá o relevo das bordas, como em nuvens 2D).
// O cursor afasta as coordenadas da amostra (a fumaça abre), o clique solta uma onda radial e as brasas são uma
// grade de células com sorteio.

// `lights` é o tamanho do array de luzes da varinha (a ponta, ou a estrela pousada, e o rastro).
export const mistFragment = (lights: number): string => `
precision highp float;
#define LIGHTS ${lights}
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uCursor;
uniform vec4 uRipple;
uniform vec4 uVeil;
uniform float uAppear;
// Luz da varinha: a ponta (ou a estrela pousada) e o rastro. xy em pixels do canvas, z a intensidade.
uniform vec3 uLights[LIGHTS];
uniform float uLightR;
// Brilho do feitiço do grimório: xy centro do livro em pixels do canvas, z o raio, w a intensidade (0 desliga).
uniform vec4 uBook;

const vec3 CRIMSON = vec3(1.0, 0.0, 0.235);
const vec3 DARK_RED = vec3(0.42, 0.0, 0.07);
const vec3 EMBER = vec3(1.0, 0.42, 0.29);
const vec3 HOT = vec3(1.0, 0.3, 0.4);
// hsl(220 30% 96%), o off-white dos brilhos do site
const vec3 WAND = vec3(0.948, 0.956, 0.972);
const mat2 OCT = mat2(1.6, 1.2, -1.2, 1.6);

float hash(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

float fbm(vec2 p) {
	float sum = 0.0;
	float amp = 0.5;
	for (int i = 0; i < 5; i++) {
		sum += amp * noise(p);
		p = OCT * p;
		amp *= 0.5;
	}
	return sum;
}

float boxDist(vec2 p, vec4 r) {
	vec2 c = (r.xy + r.zw) * 0.5;
	vec2 b = abs(p - c) - (r.zw - r.xy) * 0.5;
	return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);
}

// Campo de fumaça: dois níveis de warping, subindo devagar. Devolve o último warp para a amostra de luz reaproveitar.
float smoke(vec2 p, out vec2 warp) {
	float t = uTime * 0.03;
	vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
	warp = vec2(fbm(p + 1.3 * q + vec2(1.7, 9.2) + t * 1.4), fbm(p + 1.3 * q + vec2(8.3, 2.8) - t));
	return fbm(p + 1.3 * warp + vec2(0.0, -uTime * 0.022));
}

vec3 embers(vec2 uv, float energy) {
	vec3 acc = vec3(0.0);
	for (int l = 0; l < 2; l++) {
		float fl = float(l);
		float scale = 11.0 + fl * 8.0;
		vec2 g = uv * scale;
		g.y -= uTime * (0.55 + fl * 0.35);
		g.x += sin(g.y * 0.4 + fl * 2.1 + uTime * 0.3) * 0.45;
		vec2 id = floor(g);
		float h = hash(id + fl * 17.0);
		if (h > 0.86) {
			vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
			float d = length(fract(g) - 0.5 - o * 0.4);
			float flicker = 0.55 + 0.45 * sin(uTime * (2.0 + h * 3.0) + h * 40.0);
			vec3 c = mix(CRIMSON, EMBER, hash(id + 1.9) * 0.35);
			acc += c * (smoothstep(0.1, 0.0, d) + 0.3 * smoothstep(0.28, 0.0, d)) * flicker * (0.7 - fl * 0.25);
		}
	}
	return acc * energy * smoothstep(1.05, 0.35, uv.y);
}

// A luz da varinha atravessando a névoa: soma as luzes com queda suave e, perto delas, ilumina a fumaça em volume
// (mais densa, mais luz) e realça as faces voltadas para a luz com uma amostra a mais do campo, deslocada na direção
// dela. Essa amostra só é feita onde há luz (o desvio é coerente por região, barato na GPU).
vec3 wandLight(vec2 sp, vec2 warp, float d) {
	float sum = 0.0;
	float core = 0.0;
	vec2 toward = vec2(0.0);
	for (int i = 0; i < LIGHTS; i++) {
		vec2 dd = (uLights[i].xy - gl_FragCoord.xy) / uLightR;
		float q = dot(dd, dd);
		float w = uLights[i].z * (exp(-q * 1.8) + 0.05 / (1.0 + q * 3.0));
		sum += w;
		core += uLights[i].z * exp(-q * 10.0);
		toward += w * dd / (sqrt(q) + 0.05);
	}
	if (sum < 0.004) return vec3(0.0);
	// Onde a ponta e o rastro se sobrepõem (a faísca parada ou voltando), a luz não soma além de ~1.
	sum = 1.0 - exp(-sum * 1.6);
	vec2 dir = toward / (length(toward) + 1e-4);
	float dt = fbm(sp + dir * 0.07 + 1.3 * warp + vec2(0.0, -uTime * 0.022));
	float facing = clamp((d - dt) * 12.0 + 0.35, 0.0, 1.0);
	float density = smoothstep(0.25, 0.75, d);
	// Duas camadas: a névoa rala, que existe em toda parte (inclusive na área escura do título), espalha um pouco de
	// luz com o desenho do campo; a fumaça densa acende forte nas faces voltadas para a faísca.
	float haze = 0.3 * smoothstep(0.15, 0.65, d) * (0.6 + 0.4 * facing);
	float glow = sum * (haze + density * sqrt(density) * (0.18 + 0.9 * facing * facing));
	// Névoa fina espalha a luz em vermelho; o que é denso e encara a luz, e o miolo junto da faísca, ficam off-white.
	// Saturação suave (1 - e^-x): o miolo clareia sem estourar o título.
	float lum = 1.0 - exp(-glow * 1.5);
	float white = smoothstep(0.35, 0.9, lum + core * density * 0.3);
	return mix(CRIMSON * 0.95, WAND, white) * lum;
}

// O feitiço do grimório acende a névoa atrás do livro: um brilho só crimson (nunca branco), mais forte na fumaça
// densa, que pulsa com o clarão do livro. Longe do título: a área dele continua em preto profundo.
vec3 bookLight(float d, float calm) {
	if (uBook.w < 0.004) return vec3(0.0);
	vec2 dd = (uBook.xy - gl_FragCoord.xy) / uBook.z;
	float q = dot(dd, dd);
	float glow = uBook.w * (exp(-q * 1.2) + 0.15 * exp(-q * 0.25));
	float body = 0.35 + 0.65 * smoothstep(0.2, 0.8, d);
	float lum = 1.0 - exp(-glow * body * 1.4);
	return CRIMSON * 0.85 * lum * (1.0 - 0.85 * calm);
}

void main() {
	float unit = 1.0 / uRes.y;
	vec2 uv = gl_FragCoord.xy * unit;
	float aspect = uRes.x / uRes.y;

	// O cursor abre a fumaça: a amostra vem de mais perto do cursor, então o desenho é empurrado para fora.
	vec2 dc = uv - uCursor.xy * unit;
	float lc = length(dc);
	float open = uCursor.z * exp(-lc * lc / 0.03);
	vec2 p = uv - normalize(dc + 1e-5) * open * 0.09;

	// Onda do clique: um anel que se expande e empurra a fumaça.
	vec2 dr = uv - uRipple.xy * unit;
	float lr = length(dr);
	float ring = uRipple.w * exp(-pow((lr - uRipple.z * 0.5) / 0.07, 2.0)) * exp(-uRipple.z * 0.9);
	p -= normalize(dr + 1e-5) * ring * 0.09;

	// Véu: perto do título a fumaça acalma e escurece; a energia cresce para longe dele (e, no paisagem, para a
	// direita). A distância é medida no menor lado da tela e a caixa do título é limitada a uma fração da tela: numa
	// tela estreita o título ocupa quase toda a largura, e sem isso a névoa sumiria dos lados e de cima.
	vec2 vc = (uVeil.xy + uVeil.zw) * 0.5;
	vec2 vh = min((uVeil.zw - uVeil.xy) * 0.5, uRes * vec2(0.36, 0.2));
	float title = boxDist(gl_FragCoord.xy, vec4(vc - vh, vc + vh)) / min(uRes.x, uRes.y);
	float calm = 1.0 - smoothstep(-0.05, 0.25, title);
	// Em retrato (celular) não há "direita" livre: a energia só depende da distância ao título.
	float side = mix(1.0, 0.55 + 0.45 * smoothstep(0.2, 0.95, uv.x / aspect), smoothstep(0.7, 1.3, aspect));
	float energy = smoothstep(0.0, 0.4, title) * side;
	energy = clamp(energy + 0.35 * smoothstep(0.35, 0.0, uv.y) * (1.0 - calm), 0.0, 1.0);

	// Fumaça contraluz: um brilho crimson atrás (camada distante, lenta) e a fumaça escura na frente, com relevo e
	// bordas finas acesas pelo brilho que passa por elas.
	vec2 far = p * 0.9 + vec2(uTime * 0.012, -uTime * 0.008);
	float back = energy * smoothstep(0.35, 0.85, fbm(far + 0.8 * vec2(fbm(far + 4.0), fbm(far + 9.0))));
	vec3 col = vec3(0.006, 0.002, 0.004) + DARK_RED * back * 0.32 + CRIMSON * pow(back, 3.0) * 0.18;

	vec2 sp = p * 1.9 + vec2(3.0, 0.0);
	vec2 warp;
	float d = smoke(sp, warp);
	// Relevo: compara com a densidade um pouco na direção da luz (vem de baixo e da direita).
	float dl = fbm(sp + vec2(0.06, -0.07) + 1.3 * warp + vec2(0.0, -uTime * 0.022));
	float lit = clamp((d - dl) * 10.0 + 0.3, 0.0, 1.0);

	float body = smoothstep(0.32, 0.82, d);
	float rim = body * (1.0 - body) * 4.0;
	vec3 smokeCol = vec3(0.014, 0.005, 0.008) * (0.4 + lit);
	smokeCol += DARK_RED * pow(lit, 1.6) * energy * 0.75;
	smokeCol += CRIMSON * pow(lit, 4.0) * energy * smoothstep(0.5, 0.85, d) * 0.55;
	smokeCol += HOT * pow(lit, 9.0) * energy * smoothstep(0.65, 0.9, d) * 0.1;
	smokeCol += CRIMSON * rim * back * 0.35;
	col = mix(col, smokeCol, body * 0.94);

	col += CRIMSON * ring * 0.2 * (0.3 + energy);
	col += embers(p, energy) * (1.0 - open);
	col *= 1.0 - 0.7 * calm;
	col *= 1.0 - 0.5 * open;
	col += wandLight(sp, warp, d);
	col += bookLight(d, calm);

	col *= uAppear;
	col += (hash(gl_FragCoord.xy * 1.37) - 0.5) / 255.0;
	gl_FragColor = vec4(max(col, 0.0), uAppear);
}
`
