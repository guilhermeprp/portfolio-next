// Gera os pôsteres do grimório a partir do modelo real (o mesmo worker, câmera e enquadramento da caixa do hero):
// livro fechado em repouso e livro aberto parado (a pose 'open-static' do reduced-motion), com fundo transparente.
//
// Uso (fora do bundle; só para quem mexer no modelo):
//   npm run build && npx next start -p 3130
//   node scripts/grimoire-poster.mjs http://localhost:3130 [closed|open]
// Sem a pose, gera as duas. Depois de mudar o modelo ou uma pose, suba a versão dela (VERSION abaixo e
// POSTER_VERSION em grimoire.tsx): os arquivos em public/assets têm cache de 1 ano.
//
// Cada pose é desenhada em 1120 px (caixa de 560 px com DPR 2) e reduzida pelo sharp para 560 e 280 px, em AVIF e
// WebP (`npx sharp-cli`, que não entra no package.json).
//
// Navegador: CHANNEL=msedge|chrome (padrão chrome). Sem GPU, o Chromium desenha com o SwiftShader (por software). A
// diferença para uma GPU de verdade é pequena: o antialias pode variar um pixel nas bordas e os degradês do couro
// podem ganhar um leve banding, que a redução para 560/280 px e a compressão disfarçam.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const BASE = process.argv[2] ?? 'http://localhost:3000'
const VERSION = { closed: 'v2', open: 'v2' }
const POSES = process.argv[3] ? [process.argv[3]] : ['closed', 'open']
const OUT = 'public/assets/image/grimoire'
const SIZES = [560, 280]
const RENDER = 560
const QUALITY = { avif: 50, webp: 78 }

// Só a caixa do livro fica visível, parada, no tamanho do render e sem fundo.
const ISOLATE = `
html, body { background: transparent !important; }
body { visibility: hidden !important; }
[data-grimoire], [data-grimoire] * { visibility: visible !important; }
[data-grimoire] {
	position: fixed !important; inset: 0 auto auto 0 !important; width: ${RENDER}px !important;
	animation: none !important; z-index: 2147483647 !important;
}
[data-grimoire] button::before { display: none !important; }
[data-grimoire] canvas { mask-image: none !important; }
`

async function renderPose(browser, pose, file) {
	const context = await browser.newContext({
		viewport: { width: 1440, height: 900 },
		deviceScaleFactor: 2,
		reducedMotion: pose === 'open' ? 'reduce' : 'no-preference',
	})
	const page = await context.newPage()
	await page.addInitScript(() => sessionStorage.setItem('pl', '1'))
	await page.goto(`${BASE}/en`, { waitUntil: 'load' })
	await page.addStyleTag({ content: ISOLATE })
	// Espera a hidratação: antes dela, o foco não carrega o 3D.
	await page.waitForFunction(() => window.__plH === 1)
	await page.waitForTimeout(300)
	const book = page.locator('[data-grimoire] button')
	// Fechado: o foco carrega o 3D sem mexer no ponteiro (sem inclinação). Aberto: o clique no reduced-motion
	// desenha direto o quadro aberto parado.
	if (pose === 'open') await book.click()
	else await book.focus()
	await page.locator('[data-grimoire] button[data-drawn]').waitFor({ timeout: 60_000 })
	// O canvas aparece em 150 ms; as molas já estão paradas.
	await page.waitForTimeout(1500)
	await page.locator('[data-grimoire] canvas').screenshot({ path: file, omitBackground: true })
	await context.close()
}

const work = mkdtempSync(join(tmpdir(), 'grimoire-poster-'))
const browser = await chromium.launch({
	channel: process.env.CHANNEL ?? 'chrome',
	args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
	for (const pose of POSES) {
		const source = join(work, `${pose}.png`)
		await renderPose(browser, pose, source)
		for (const size of SIZES)
			for (const format of ['avif', 'webp']) {
				const target = `${OUT}/grimoire-${pose}-${size}-${VERSION[pose]}.${format}`
				execFileSync(
					'npx',
					[
						'--yes',
						'sharp-cli',
						'-i',
						source,
						'-o',
						target,
						'-f',
						format,
						'-q',
						String(QUALITY[format]),
						'resize',
						String(size),
					],
					{ stdio: 'inherit', shell: process.platform === 'win32' },
				)
				console.log(target)
			}
	}
} finally {
	await browser.close()
	rmSync(work, { recursive: true, force: true })
}
