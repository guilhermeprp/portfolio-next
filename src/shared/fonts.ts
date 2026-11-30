import { Lora } from 'next/font/google'

// Fonte dos títulos. A variável --font-lora fica no <html> (ver layout.tsx), então qualquer CSS da página a usa.
export const lora = Lora({ subsets: ['latin'], variable: '--font-lora' })
