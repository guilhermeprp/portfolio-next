import { expect, test, type Page } from '@playwright/test'
import { PROJECTS } from '../src/app/_components/projects/projects-data'

const PT_HEADERS = { 'accept-language': 'pt-BR,pt;q=0.9,en;q=0.8' }

const SUBTITLE_PT = 'Conjurando layouts incríveis'

const skipPreLoader = (page: Page) => page.addInitScript(() => sessionStorage.setItem('pl', '1'))

// Erros de console e de página (inclui violações de CSP).
const collectErrors = (page: Page) => {
	const errors: string[] = []
	page.on('pageerror', (error) => errors.push(error.message))
	page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()))
	return errors
}

test.describe('redirecionamento da raiz', () => {
	test('sem cookie, segue o Accept-Language', async ({ request }) => {
		const res = await request.get('/', { headers: PT_HEADERS, maxRedirects: 0 })
		expect(res.status()).toBe(307)
		expect(new URL(res.headers()['location'], 'http://localhost').pathname).toBe('/pt')
	})

	test('o cookie lang vale mais que o Accept-Language', async ({ request }) => {
		const res = await request.get('/', {
			headers: { ...PT_HEADERS, cookie: 'lang=en' },
			maxRedirects: 0,
		})
		expect(res.status()).toBe(307)
		expect(new URL(res.headers()['location'], 'http://localhost').pathname).toBe('/en')
	})
})

for (const { lang, htmlLang } of [
	{ lang: 'en', htmlLang: 'en' },
	{ lang: 'pt', htmlLang: 'pt-BR' },
]) {
	test(`/${lang} carrega, hidrata e não gera erros`, async ({ page }) => {
		const errors = collectErrors(page)
		await skipPreLoader(page)

		const res = await page.goto(`/${lang}`)
		expect(res?.status()).toBe(200)
		await expect(page.locator('html')).toHaveAttribute('lang', htmlLang)
		await expect(page.locator('#hero-title')).toBeVisible()
		await page.waitForFunction(() => (window as typeof window & { __plH?: number }).__plH === 1)

		expect(errors).toEqual([])
	})
}

for (const { from, to, name, htmlLang } of [
	{ from: 'en', to: 'pt', name: 'Português', htmlLang: 'pt-BR' },
	{ from: 'pt', to: 'en', name: 'English', htmlLang: 'en' },
]) {
	test(`bandeira troca de /${from} para /${to} e lembra a escolha`, async ({ page, context }) => {
		await skipPreLoader(page)
		await page.goto(`/${from}`)

		await page.locator('header nav button[aria-expanded]').click()
		await page.getByRole('link', { name }).click()

		await expect(page).toHaveURL(new RegExp(`/${to}$`))
		await expect(page.locator('html')).toHaveAttribute('lang', htmlLang)
		const cookies = await context.cookies()
		expect(cookies.find((c) => c.name === 'lang')?.value).toBe(to)

		await page.goto('/')
		await expect(page).toHaveURL(new RegExp(`/${to}$`))
	})
}

test('primeira visita mostra o pre-loader e ele termina', async ({ page }) => {
	await page.addInitScript(() => {
		window.addEventListener('pl:done', () => ((window as typeof window & { __plDone?: number }).__plDone = 1))
	})
	await page.goto('/en')
	await expect(page.locator('html')).toHaveAttribute('data-pl', /.+/)

	await page.waitForFunction(() => (window as typeof window & { __plDone?: number }).__plDone === 1, null, {
		timeout: 6_000,
	})
	await expect(page.locator('html')).not.toHaveAttribute('data-pl', /.*/)
})

test('com reduced-motion, o título vem pronto: subtítulo visível, texto uma vez e o "i" com o pingo da fonte', async ({
	page,
}) => {
	await skipPreLoader(page)
	await page.goto('/pt')
	await page.waitForFunction(() => (window as typeof window & { __plH?: number }).__plH === 1)

	const title = page.locator('#hero-title')
	await expect(title.getByText(SUBTITLE_PT, { exact: true })).toHaveCSS('opacity', '0.9')
	const text = await title.evaluate((h1) => h1.textContent ?? '')
	expect(text.match(/Desenvolvimento/g)).toHaveLength(1)
	await expect(title.locator('[data-wand-title]')).not.toHaveAttribute('data-landed')
	await expect(page.locator('canvas')).toHaveCount(0)
})

test('com animação, o subtítulo já vem visível antes da faísca pousar', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' })
	await skipPreLoader(page)
	await page.goto('/pt')

	const title = page.locator('#hero-title')
	await expect(title.locator('[data-wand-title]')).not.toHaveAttribute('data-landed')
	await expect(title.getByText(SUBTITLE_PT, { exact: true })).toHaveCSS('opacity', '0.9')
})

test('com reduced-motion, o hero fica com o fundo estático e sem a névoa', async ({ page }) => {
	await skipPreLoader(page)
	await page.goto('/pt')
	await page.waitForFunction(() => (window as typeof window & { __plH?: number }).__plH === 1)

	const mist = page.locator('#home [data-hero-mist]')
	await expect(mist).toBeVisible()
	const staticBackground = await mist.evaluate((el) => getComputedStyle(el, '::before').backgroundImage)
	expect(staticBackground).toContain('gradient')
	await expect(mist.locator('canvas')).toHaveCount(0)
})

test('com animação, o canvas da névoa aparece sem erros', async ({ page }) => {
	const errors = collectErrors(page)
	await page.emulateMedia({ reducedMotion: 'no-preference' })
	await skipPreLoader(page)
	await page.goto('/pt')

	// Mesma exigência do motor: sem WebGL com desempenho de GPU, a névoa não roda de propósito.
	const hasWebGL = await page.evaluate(
		() => !!document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true }),
	)
	test.skip(!hasWebGL, 'WebGL com GPU indisponível neste navegador')

	const canvas = page.locator('#home [data-hero-mist] canvas')
	await expect(canvas).toHaveCount(1)
	// Se o worker falhar (shader, contexto), o motor remove o canvas: ele precisa continuar lá depois da compilação.
	await page.waitForTimeout(1500)
	await expect(canvas).toHaveCount(1)
	expect(errors).toEqual([])
})

test.describe('grimório do hero', () => {
	// O CI desenha o WebGL por software (SwiftShader): montar a cena e compilar os shaders do primeiro quadro levam 11 s
	// numa máquina local e passam de 15 s no runner, contra milissegundos numa GPU. A espera é longa por isso, e os testes que desenham são lentos.
	const FIRST_DRAW_TIMEOUT = 45_000

	const gotoHero = async (page: Page, reducedMotion: 'reduce' | 'no-preference') => {
		await page.setViewportSize({ width: 1440, height: 900 })
		await page.emulateMedia({ reducedMotion })
		await skipPreLoader(page)
		await page.goto('/en')
		await page.waitForFunction(() => (window as typeof window & { __plH?: number }).__plH === 1)
	}

	test('sem interação, o three não baixa: JS dentro do orçamento e nenhum canvas do grimório', async ({
		page,
	}) => {
		const errors = collectErrors(page)
		await gotoHero(page, 'no-preference')
		await page.waitForLoadState('load')
		// Dá tempo a qualquer import dinâmico disparado na hidratação (a névoa) de chegar.
		await page.waitForTimeout(1000)

		const scriptBytes = await page.evaluate(() =>
			(performance.getEntriesByType('resource') as PerformanceResourceTiming[])
				.filter((entry) => entry.initiatorType === 'script')
				.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
		)
		expect(scriptBytes).toBeLessThanOrEqual(160_000)
		await expect(page.locator('[data-grimoire] canvas')).toHaveCount(0)
		expect(errors).toEqual([])
	})

	test('o pôster do livro fechado carrega', async ({ page }) => {
		await gotoHero(page, 'no-preference')
		const poster = page.locator('[data-grimoire] img')
		await expect(poster).toHaveJSProperty('complete', true)
		expect(await poster.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(
			/grimoire-closed-\d+-v\d+\./,
		)
		expect(await poster.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
	})

	test('no desktop, o livro não cobre o título', async ({ page }) => {
		await gotoHero(page, 'reduce')
		const book = await page.locator('[data-grimoire] button').boundingBox()
		const title = await page.locator('#hero-title').boundingBox()
		if (!book || !title) throw new Error('livro ou título sem caixa')
		const overlaps =
			book.x < title.x + title.width &&
			title.x < book.x + book.width &&
			book.y < title.y + title.height &&
			title.y < book.y + book.height
		expect(overlaps).toBe(false)
	})

	test('com mouse e animação, mover o mouse no hero traz o canvas do grimório sem erros', async ({
		page,
	}) => {
		const errors = collectErrors(page)
		await gotoHero(page, 'no-preference')

		// Mesma exigência do worker: sem WebGL2 com desempenho de GPU, o grimório fica no pôster de propósito.
		const hasWebGL2 = await page.evaluate(
			() => !!document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }),
		)
		test.skip(!hasWebGL2, 'WebGL2 com GPU indisponível neste navegador')
		test.slow()

		await page.mouse.move(300, 300)
		await page.mouse.move(320, 320)
		await expect(page.locator('[data-grimoire] canvas')).toHaveCount(1)
		await expect(page.locator('[data-grimoire] button')).toHaveAttribute('data-drawn', '', {
			timeout: FIRST_DRAW_TIMEOUT,
		})
		expect(errors).toEqual([])
	})

	test('com animação, o hover não abre o livro; o clique dispara o feitiço e cliques no meio são ignorados', async ({
		page,
	}) => {
		const errors = collectErrors(page)
		await gotoHero(page, 'no-preference')
		const hasWebGL2 = await page.evaluate(
			() => !!document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }),
		)
		test.skip(!hasWebGL2, 'WebGL2 com GPU indisponível neste navegador')
		test.slow()

		const grimoire = page.locator('[data-grimoire]')
		const book = page.getByRole('button', { name: 'Open the grimoire' })
		const box = await grimoire.boundingBox()
		if (!box) throw new Error('caixa do livro sem medida')
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 })
		await expect(book).toHaveAttribute('data-drawn', '', { timeout: FIRST_DRAW_TIMEOUT })
		await page.waitForTimeout(300)
		await expect(grimoire).toHaveAttribute('data-grimoire-state', 'closed')

		// A caixa flutua (animação CSS): o clique não espera ela parar.
		await book.click({ force: true })
		await expect(grimoire).toHaveAttribute('data-grimoire-state', 'open')
		await expect(book).toHaveAttribute('aria-busy', 'true')
		await book.click({ force: true })
		await expect(book).toHaveAttribute('aria-pressed', 'true')
		await page.waitForTimeout(1500)
		expect(errors).toEqual([])
	})

	test('pelo teclado, Enter abre e fecha o grimório', async ({ page }) => {
		const errors = collectErrors(page)
		await gotoHero(page, 'reduce')
		const book = page.getByRole('button', { name: 'Open the grimoire' })
		await book.focus()
		await expect(book).toHaveAttribute('aria-pressed', 'false')
		await page.keyboard.press('Enter')
		await expect(book).toHaveAttribute('aria-pressed', 'true')
		await page.keyboard.press('Enter')
		await expect(book).toHaveAttribute('aria-pressed', 'false')
		await expect(book).not.toHaveAttribute('aria-busy', 'true', { timeout: 15_000 })
		expect(errors).toEqual([])
	})

	test('com reduced-motion, acionar o livro dá um quadro aberto parado, sem erros', async ({ page }) => {
		const errors = collectErrors(page)
		await gotoHero(page, 'reduce')
		await page.getByRole('button', { name: 'Open the grimoire' }).click()
		await expect(page.locator('[data-grimoire]')).toHaveAttribute('data-grimoire-state', 'open-static')
		// O 3D (ou o pôster, sem WebGL2 com GPU) termina de carregar antes de conferir o console.
		await expect(page.locator('[data-grimoire] button')).not.toHaveAttribute('aria-busy', 'true', {
			timeout: 15_000,
		})
		await page.getByRole('button', { name: 'Open the grimoire' }).click()
		await expect(page.locator('[data-grimoire]')).toHaveAttribute('data-grimoire-state', 'closed')
		expect(errors).toEqual([])
	})
})

test.describe('grimório no toque', () => {
	test.use({ hasTouch: true, viewport: { width: 412, height: 900 } })

	test('em 412 px, tocar no livro abre e fecha', async ({ page }) => {
		const errors = collectErrors(page)
		await skipPreLoader(page)
		await page.goto('/en')
		const book = page.getByRole('button', { name: 'Open the grimoire' })
		await book.tap()
		await expect(book).toHaveAttribute('aria-pressed', 'true')
		await book.tap()
		await expect(book).toHaveAttribute('aria-pressed', 'false')
		expect(errors).toEqual([])
	})
})

for (const width of [360, 412, 1440]) {
	test(`em ${width} px, a página não rola na horizontal`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 })
		await page.emulateMedia({ reducedMotion: 'no-preference' })
		await skipPreLoader(page)
		await page.goto('/pt')
		await page.waitForFunction(() => (window as typeof window & { __plH?: number }).__plH === 1)

		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
		expect(overflow).toBeLessThanOrEqual(0)
	})
}

test('no desktop, cada linha de projeto é um link para o site', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 })
	await skipPreLoader(page)
	await page.goto('/en')
	await page.waitForFunction(() => (window as typeof window & { __plH?: number }).__plH === 1)

	const links = page.locator('#projects li h3 a')
	await expect(links).toHaveCount(PROJECTS.length)
	for (let i = 0; i < PROJECTS.length; i++) {
		const project = PROJECTS[i]
		await expect(links.nth(i)).toHaveAttribute('href', project.url)
		await expect(links.nth(i)).toHaveAttribute('target', '_blank')
		await expect(links.nth(i)).toHaveAttribute('rel', 'noopener noreferrer')
	}
})

test.describe('cursor de ponto', () => {
	const gotoDesktop = async (page: Page, lang: 'pt' | 'en', reducedMotion: 'reduce' | 'no-preference') => {
		await page.setViewportSize({ width: 1440, height: 900 })
		await page.emulateMedia({ reducedMotion })
		await skipPreLoader(page)
		await page.goto(`/${lang}`)
		await page.waitForFunction(() => (window as typeof window & { __plH?: number }).__plH === 1)
	}

	test('com mouse e animação, depois de mover o mouse existe o ponto e o html é marcado', async ({
		page,
	}) => {
		await gotoDesktop(page, 'en', 'no-preference')
		await page.mouse.move(300, 300)
		await page.mouse.move(320, 320)
		await expect(page.locator('html')).toHaveAttribute('data-cursor', '')
		await expect(page.locator('[data-cursor-dot]')).toHaveCount(1)
		await expect(page.locator('[data-cursor-dot]')).toHaveAttribute('data-visible', 'true')
		expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).toBe('none')
	})

	test('sobre um link a lente abre, e fora dele volta o ponto', async ({ page }) => {
		await gotoDesktop(page, 'en', 'no-preference')
		const lens = page.locator('[data-cursor-lens]')
		const link = page.getByRole('link', { name: 'About' })
		const box = (await link.boundingBox())!
		await page.mouse.move(box.x + box.width / 2 - 4, box.y + box.height / 2)
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
		await expect(lens).toHaveAttribute('data-state', 'link')
		await page.mouse.move(700, 600)
		await expect(lens).toHaveAttribute('data-state', '')
	})

	test('sobre uma linha de Projetos a bola mostra o rótulo, e no menu continua a lente', async ({ page }) => {
		for (const [lang, label] of [
			['en', 'Visit'],
			['pt', 'Visitar'],
		] as const) {
			await gotoDesktop(page, lang, 'no-preference')
			const bubble = page.locator('[data-cursor-bubble]')
			const row = page.locator('li[data-cursor-label]').first()
			await row.scrollIntoViewIfNeeded()
			const box = (await row.boundingBox())!
			await page.mouse.move(box.x + box.width / 2 - 4, box.y + box.height / 2)
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
			await expect(bubble).toHaveAttribute('data-state', 'label')
			await expect(bubble).toHaveText(label)
		}
		await page.evaluate(() => window.scrollTo(0, 0))
		const link = page.getByRole('link', { name: 'Sobre' })
		const box = (await link.boundingBox())!
		await page.mouse.move(box.x + box.width / 2 - 4, box.y + box.height / 2)
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
		await expect(page.locator('[data-cursor-lens]')).toHaveAttribute('data-state', 'link')
	})

	test('com reduced-motion o ponto não existe e a seta do sistema fica', async ({ page }) => {
		await gotoDesktop(page, 'en', 'reduce')
		// Os hooks começam em false: dá tempo de os efeitos rodarem antes de afirmar que o ponto não veio.
		await page.waitForTimeout(500)
		await page.mouse.move(300, 300)
		await page.mouse.move(320, 320)
		await expect(page.locator('[data-cursor-dot]')).toHaveCount(0)
		await expect(page.locator('html')).not.toHaveAttribute('data-cursor')
		expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).not.toBe('none')
	})
})

test.describe('404 no idioma do visitante', () => {
	const MESSAGES = {
		pt: { title: 'Página não encontrada', back: 'Ir para a página inicial' },
		en: { title: 'Page not found', back: 'Go to the home page' },
	}

	for (const lang of ['pt', 'en'] as const) {
		test(`/${lang}/nao-existe mostra só a mensagem em ${lang}`, async ({ page }) => {
			const other = lang === 'pt' ? 'en' : 'pt'
			await page.goto(`/${lang}/nao-existe`)
			await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(MESSAGES[lang].title)
			await expect(page.getByText(MESSAGES[other].title)).toBeHidden()
			await expect(page.getByRole('link', { name: MESSAGES[lang].back })).toHaveAttribute('href', `/${lang}`)
			await expect(page.locator('html')).toHaveAttribute('data-lang', lang)
		})
	}

	test('fora de /pt e /en usa o cookie, depois o idioma do navegador', async ({ browser, baseURL }) => {
		const withCookie = await browser.newContext({ locale: 'en-US' })
		await withCookie.addCookies([{ name: 'lang', value: 'pt', url: baseURL! }])
		const a = await withCookie.newPage()
		await a.goto('/xyz')
		await expect(a.getByRole('heading', { level: 1 })).toHaveText(MESSAGES.pt.title)
		await withCookie.close()

		const browserPt = await browser.newContext({ locale: 'pt-BR' })
		const b = await browserPt.newPage()
		await b.goto('/xyz')
		await expect(b.getByRole('heading', { level: 1 })).toHaveText(MESSAGES.pt.title)
		await browserPt.close()
	})
})
