import type { Dictionary } from '@/language/dictionaries'

export type ProjectData = {
	id: keyof Dictionary['projects']['items']
	base: string
	w: number
	h: number
	color: string
}

// Imagens pré-convertidas (AVIF + WebP) em /public; w e h são as dimensões reais dos arquivos.
export const PROJECTS = [
	{ id: "ailos", base: "ailos", w: 720, h: 406, color: "#c0c9d2" },
	{ id: "stf", base: "stf-site", w: 720, h: 372, color: "#d7d7d7" },
	{ id: "agileContent", base: "agile-content-site", w: 720, h: 368, color: "#383431" },
	{ id: "unipHc", base: "unip-hc", w: 612, h: 408, color: "#F2F2F2" },
	{ id: "genshin", base: "genshin-dmg-site", w: 720, h: 368, color: "#383632" },
	{ id: "pokemon", base: "show-off-site", w: 720, h: 368, color: "#3c4547" },
] as const satisfies readonly ProjectData[]
