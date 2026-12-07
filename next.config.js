const isDev = process.env.NODE_ENV !== 'production'

// 'unsafe-inline' no script-src: os scripts inline do Next mudam a cada build. NAO acrescentar hash/nonce
// ao script-src: o navegador passa a ignorar 'unsafe-inline' e quebra o pre-loader e a hidratacao.
const csp = [
	"default-src 'self'",
	`script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data:",
	"font-src 'self'",
	`connect-src 'self'${isDev ? ' ws:' : ''}`,
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
	"manifest-src 'self'",
	"worker-src 'self'",
].join('; ')

/** @type {import('next').NextConfig} */
module.exports = {
	poweredByHeader: false,
	// CSS embutido no HTML: o primeiro paint não espera as folhas de estilo chegarem pela rede (na 4G lenta, elas só
	// terminavam por volta de 1,9 s). Custa uns 20 KB a mais no HTML, sem cache entre /en e /pt: compensa numa
	// página só.
	experimental: { inlineCss: true },
	async headers() {
		return [
			{
				source: '/:path*',
				headers: [
					{ key: 'Content-Security-Policy', value: csp },
					{ key: 'Strict-Transport-Security', value: 'max-age=63072000' },
					{ key: 'X-Content-Type-Options', value: 'nosniff' },
					{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
					{
						key: 'Permissions-Policy',
						value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
					},
					{ key: 'X-Frame-Options', value: 'DENY' },
					{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
				],
			},
			{
				source: '/assets/:path*',
				headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
			},
		]
	},
}
