import type { Dictionary } from '@/language/dictionaries'

export type ProjectData = {
	id: keyof Dictionary['projects']['items']
	base: string
	w: number
	h: number
	color: string
	url: string
	// Complemento do nome acessível do botão do card, ex.: "Explorar mais: UNIP HC (GitHub)".
	linkNote?: string
}

// Imagens pré-convertidas (AVIF + WebP) em /public; w e h são as dimensões reais dos arquivos.
export const PROJECTS = [
	{
		id: 'ailos',
		base: 'ailos',
		w: 720,
		h: 406,
		color: '#c0c9d2',
		url: 'https://ailos-challenge.vercel.app/',
	},
	{ id: 'stf', base: 'stf-site', w: 720, h: 372, color: '#d7d7d7', url: 'https://portal.stf.jus.br/' },
	{
		id: 'agileContent',
		base: 'agile-content-site',
		w: 720,
		h: 368,
		color: '#383431',
		url: 'https://agile-content-challenge.vercel.app/',
	},
	{
		id: 'unipHc',
		base: 'unip-hc',
		w: 612,
		h: 408,
		color: '#F2F2F2',
		url: 'https://github.com/guilhermeprp/horas_c',
		linkNote: 'GitHub',
	},
	{
		id: 'genshin',
		base: 'genshin-dmg-site',
		w: 720,
		h: 368,
		color: '#383632',
		url: 'https://genshin-dmg.vercel.app/',
	},
	{
		id: 'pokemon',
		base: 'show-off-site',
		w: 720,
		h: 368,
		color: '#3c4547',
		url: 'https://show-off-pokemon.vercel.app/',
	},
] as const satisfies readonly ProjectData[]
