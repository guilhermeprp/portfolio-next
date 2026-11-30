import type { Dictionary } from '@/language/dictionaries'

export type Letter = { char: string; index: number }
export type Word = { text: string; letters: Letter[]; start: number; highlight: boolean }

// Quebra o título em palavras (que não podem partir no meio) e letras com índice global, para a cascata.
export function splitTitle(t: Dictionary['banner']): { words: Word[]; total: number } {
	const words: Word[] = []
	let index = 0
	const segments = [
		{ text: t.titleBefore, highlight: false },
		{ text: t.titleHighlight, highlight: true },
		{ text: t.titleAfter, highlight: false },
	]
	for (const { text, highlight } of segments) {
		for (const raw of text.split(' ').filter(Boolean)) {
			const letters = Array.from(raw).map((char) => ({ char, index: index++ }))
			words.push({ text: raw, letters, start: letters[0].index, highlight })
		}
	}
	return { words, total: index }
}
