import { Lora, Roboto } from 'next/font/google'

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
