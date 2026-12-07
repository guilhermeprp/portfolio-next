// O feitiço da varinha no título do hero: a faísca percorre o título, acende cada letra quando passa por ela,
// pousa no pingo do "i" e vira uma estrela. O subtítulo não participa: já vem visível.
// O CSS (hero-title.module.css) deixa as letras apagadas e tem uma reserva que acende tudo sozinha se este JS não vier.
import { whenMistSettled } from '@/shared/lib/mist-ready'
import { publishWandLight } from '@/shared/lib/wand-light'
import { measureTitle, offsetWithin, passTimes, wandPath, type MeasuredTitle, type Sample } from './wand-path'
import { playRibbon } from './wand-ribbon'

// Mesmo atraso da reserva em CSS (animation-delay das letras): passou dele, as letras já estão acendendo sozinhas.
const FALLBACK_MS = 2600

const GLOW = 'hsl(220 30% 96%)'
const GLOW_SOFT = 'hsl(220 30% 96% / 0.75)'
const DARK = '0 0 0 transparent, 0 0 0 transparent'
const IGNITE: Keyframe[] = [
	{ opacity: 0.22, filter: 'brightness(1)', textShadow: DARK },
	{
		offset: 0.08,
		opacity: 1,
		filter: 'brightness(1.6)',
		textShadow: `0 0 0.2em ${GLOW}, 0 0 0.6em ${GLOW_SOFT}`,
	},
	{ offset: 0.4, filter: 'brightness(2.2)', textShadow: `0 0 0.15em ${GLOW}, 0 0 0.5em ${GLOW_SOFT}` },
	{ opacity: 1, filter: 'brightness(1)', textShadow: DARK },
]
// No vermelho, brightness viraria rosa: o brilho vem só do text-shadow.
const IGNITE_RED: Keyframe[] = IGNITE.map((frame) =>
	Object.fromEntries(Object.entries(frame).filter(([key]) => key !== 'filter')),
)

// Acende cada letra quando a ponta passa por ela e apaga o contorno da palavra quando a ponta sai dela.
function igniteLetters(title: MeasuredTitle, samples: Sample[], delay: number): Animation[] {
	const times = passTimes(title, samples)
	const letters = title.letters.map((l, i) => {
		const red = title.words[l.word].el.classList.contains('highlight')
		l.el.style.animation = 'none'
		return l.el.animate(red ? IGNITE_RED : IGNITE, {
			duration: 480,
			delay: delay + times.letters[i],
			easing: 'ease-out',
			fill: 'both',
		})
	})
	const ghosts = title.words.map((w, i) =>
		w.el.animate([{ opacity: 1 }, { opacity: 0 }], {
			duration: 360,
			delay: delay + times.wordEnds[i] + 60,
			easing: 'ease-out',
			fill: 'both',
			pseudoElement: '::before',
		}),
	)
	return [...letters, ...ghosts]
}

// Tempo que a reserva em CSS já correu na primeira letra (0 se ela ainda não começou ou está parada pelo pre-loader).
const fallbackElapsed = (letter: HTMLElement | null | undefined): number =>
	Number(letter?.getAnimations()[0]?.currentTime ?? 0)

// Quanto a faísca espera, no máximo, a névoa ficar pronta.
const MIST_WAIT_MS = 800
// Folga entre o fim da espera e a reserva em CSS, para a medição do título e o atraso do gesto.
const FALLBACK_MARGIN_MS = 300

// A espera não pode empurrar o gesto para depois da reserva. Com pre-loader, a reserva fica parada até a tela abrir e
// sobra a espera toda; sem ele, ela corre desde o primeiro paint e, num aparelho lento, sobra pouco ou nada.
const mistWaitBudget = (firstLetter: HTMLElement | null): number =>
	Math.max(0, Math.min(MIST_WAIT_MS, FALLBACK_MS - fallbackElapsed(firstLetter) - FALLBACK_MARGIN_MS))

// Roda quando o pre-loader abre a tela (ou logo, sem ele), as fontes carregaram (as posições das letras dependem
// delas) e a névoa ficou pronta, ou se soube que não virá, ou acabou o tempo de espera.
function whenHeroReady(firstLetter: HTMLElement | null, run: (delay: number) => void): () => void {
	const html = document.documentElement
	let cancelled = false
	let stopMistWait = () => {}
	const open = () => html.getAttribute('data-pl') === null || html.getAttribute('data-pl') === '3'
	const go = () =>
		document.fonts.ready.then(() => {
			if (cancelled) return
			stopMistWait = whenMistSettled(mistWaitBudget(firstLetter), () => {
				run(html.getAttribute('data-hero') === 'pl' ? 280 : 60)
			})
		})
	const observer = new MutationObserver(() => {
		if (!open()) return
		observer.disconnect()
		go()
	})
	if (open()) go()
	else observer.observe(html, { attributes: true, attributeFilter: ['data-pl'] })
	return () => {
		cancelled = true
		stopMistWait()
		observer.disconnect()
	}
}

export function castWandSpell(heading: HTMLElement): () => void {
	const html = document.documentElement
	const title = heading.querySelector<HTMLElement>('[data-wand-title]')
	const dot = heading.querySelector<HTMLElement>('[data-wand-pip]')
	if (!title || !dot) return () => {}
	if (!html.hasAttribute('data-hero') || matchMedia('(prefers-reduced-motion: reduce)').matches)
		return () => {}

	let animations: Animation[] = []
	let stopRibbon = () => {}
	let gestureWidth = 0

	// A fita foi traçada para a largura medida: se a largura muda no meio do gesto, encerra tudo no estado final.
	const onResize = () => {
		if (window.innerWidth === gestureWidth) return
		stopRibbon()
		animations.forEach((a) => a.finish())
		land()
	}
	const land = () => {
		window.removeEventListener('resize', onResize)
		title.setAttribute('data-landed', '')
		publishWandLight({ kind: 'star', el: dot })
	}

	const cast = (delay: number) => {
		const measured = measureTitle(title)
		const letters = title.querySelectorAll<HTMLElement>('[data-c]')
		// JS atrasado: a reserva já está acendendo as letras, então a faísca só pousa quando ela termina.
		if (fallbackElapsed(letters[0]) >= FALLBACK_MS) {
			letters[letters.length - 1]
				?.getAnimations()[0]
				?.finished.then(land)
				.catch(() => {})
			return
		}
		const samples = wandPath(measured, offsetWithin(dot, title))
		// As letras e o relógio da fita nascem na mesma tarefa, então começam no mesmo quadro.
		animations = igniteLetters(measured, samples, delay)
		stopRibbon = playRibbon({ parent: title, samples, em: measured.em, delay, onDone: land })
		gestureWidth = window.innerWidth
		window.addEventListener('resize', onResize, { passive: true })
	}

	const stopGate = whenHeroReady(title.querySelector<HTMLElement>('[data-c]'), cast)
	return () => {
		stopGate()
		stopRibbon()
		window.removeEventListener('resize', onResize)
		animations.forEach((a) => a.cancel())
		title.querySelectorAll<HTMLElement>('[data-c]').forEach((l) => l.style.removeProperty('animation'))
		title.removeAttribute('data-landed')
		publishWandLight({ kind: 'off' })
	}
}
