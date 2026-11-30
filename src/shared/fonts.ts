import { Lora, Roboto } from 'next/font/google'
import localFont from 'next/font/local'

// As variáveis ficam no <html> (ver layout.tsx), então qualquer CSS da página as usa.
// Lora: só o h1 do hero.
export const lora = Lora({ subsets: ['latin'], variable: '--font-lora' })

// Títulos de seção, de projeto e de card: Roboto no peso Black real (nada de negrito sintetizado).
export const robotoBlack = Roboto({
	weight: '900',
	subsets: ['latin'],
	variable: '--font-title',
	preload: false,
})

// Cinzel 600 (OFL) só nos títulos de seção ("Cap. I · Sobre"). O arquivo é um subset com letras, acentos do
// português e o "·"; sem preload porque os títulos ficam abaixo da dobra e não devem competir com o LCP.
export const cinzelDisplay = localFont({
	src: './fonts/cinzel-titles.woff2',
	weight: '600',
	display: 'swap',
	preload: false,
	adjustFontFallback: 'Times New Roman',
	fallback: ['Georgia', 'serif'],
	variable: '--font-display',
})
