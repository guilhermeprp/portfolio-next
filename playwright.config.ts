import { defineConfig } from '@playwright/test'

const PORT = process.env.PORT ?? '3000'
const BASE_URL = `http://localhost:${PORT}`
const isCI = !!process.env.CI

export default defineConfig({
	testDir: './e2e',
	forbidOnly: isCI,
	retries: isCI ? 1 : 0,
	reporter: isCI ? [['github'], ['html']] : 'list',
	use: {
		baseURL: BASE_URL,
		// Chrome do sistema (no GitHub Actions já vem instalado): não baixamos navegadores.
		channel: 'chrome',
		// WebGL por software para a névoa do hero: sem GPU (CI, headless), o Chrome só o oferece com a SwiftShader liberada.
		launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
		reducedMotion: 'reduce',
		locale: 'en-US',
		trace: 'retain-on-failure',
	},
	// Serve o build já gerado: rode `npm run build` antes.
	webServer: {
		command: `npm run start -- -p ${PORT}`,
		url: `${BASE_URL}/en`,
		reuseExistingServer: !isCI,
		timeout: 60_000,
	},
})
