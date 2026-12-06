'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { isLightNetwork } from '@/shared/lib/may-animate'
import type { GrimoireEngine, GrimoireStatus } from './grimoire-engine'
import styles from './grimoire.module.css'

// full: 3D depois do primeiro gesto. light: economia de dados, rede lenta ou sem OffscreenCanvas/WebGL2 com GPU, só
// o pôster. still: reduced-motion, nada baixa na carga; ao acionar, o 3D desenha um quadro aberto parado.
type Mode = 'pending' | 'full' | 'light' | 'still'

// Pôsteres gerados do modelo (scripts/grimoire-poster.mjs), no enquadramento da caixa: o 1º quadro do canvas cai em
// cima deles sem salto. Ao gerar de novo, suba a versão (cache de 1 ano em public/assets).
const POSTER_VERSION = 'v1'
const POSTER_SIZES = '(min-width: 1024px) clamp(300px, 30vw, 440px), clamp(200px, 60vw, 280px)'

function Poster({ pose }: { pose: 'closed' | 'open' }): React.JSX.Element {
	const file = (size: number, format: string) =>
		`/assets/image/grimoire/grimoire-${pose}-${size}-${POSTER_VERSION}.${format}`
	const srcSet = (format: string) => `${file(280, format)} 280w, ${file(560, format)} 560w`
	return (
		<picture>
			<source type="image/avif" srcSet={srcSet('avif')} sizes={POSTER_SIZES} />
			<img
				src={file(560, 'webp')}
				srcSet={srcSet('webp')}
				sizes={POSTER_SIZES}
				width={560}
				height={560}
				alt=""
				decoding="async"
				fetchPriority={pose === 'closed' ? 'low' : 'auto'}
				className={styles.poster}
			/>
		</picture>
	)
}

const MOTION_QUERY = '(prefers-reduced-motion: no-preference)'

function detectMode(): Mode {
	if (!window.matchMedia(MOTION_QUERY).matches) return 'still'
	if (isLightNetwork() || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return 'light'
	return 'full'
}

// O modo só se decide no navegador: no servidor e na hidratação vale 'pending' (sem mismatch nem gatilhos).
function subscribeMotion(onChange: () => void): () => void {
	const media = window.matchMedia(MOTION_QUERY)
	media.addEventListener('change', onChange)
	return () => media.removeEventListener('change', onChange)
}

// Chama `load` uma vez, no primeiro gesto que mostra interesse no hero: mouse se movendo nele, toque nele ou foco no
// botão. Rolar não conta: o three não baixa para quem só passa pela página (nem para o Lighthouse).
function useFirstGesture(button: HTMLButtonElement | null, enabled: boolean, load: () => void): void {
	useEffect(() => {
		const hero = button?.closest('section')
		if (!enabled || !button || !hero) return
		const controller = new AbortController()
		const fire = () => {
			controller.abort()
			load()
		}
		const options = { passive: true, signal: controller.signal }
		hero.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && fire(), options)
		hero.addEventListener('pointerdown', fire, options)
		button.addEventListener('focus', fire, options)
		return () => controller.abort()
	}, [button, enabled, load])
}

// Grimório do hero. O servidor já reserva a caixa (sem CLS) com o botão e o pôster do livro fechado; o 3D só entra
// depois do primeiro gesto, num worker, e cobre o pôster quando o primeiro quadro está pronto.
export default function Grimoire({ label }: { label: string }): React.JSX.Element {
	const [button, setButton] = useState<HTMLButtonElement | null>(null)
	const detected = useSyncExternalStore(subscribeMotion, detectMode, () => 'pending' as const)
	// Sem WebGL2 com GPU, o worker avisa 'failed' e o livro passa ao modo leve.
	const [failed, setFailed] = useState(false)
	const mode: Mode = failed ? 'light' : detected
	const [open, setOpen] = useState(false)
	const [busy, setBusy] = useState(false)
	const [drawn, setDrawn] = useState(false)
	const engine = useRef<GrimoireEngine | null>(null)

	const onStatus = useCallback((status: GrimoireStatus) => {
		setBusy(false)
		setDrawn(status === 'drawn')
		if (status === 'failed') setFailed(true)
	}, [])

	const loading = useRef(false)
	const load = useCallback(
		(options: { still?: boolean; open?: boolean } = {}) => {
			if (!button || loading.current) return
			loading.current = true
			setBusy(true)
			import('./grimoire-engine')
				.then(({ mountGrimoire }) => {
					engine.current = mountGrimoire(button, styles.canvas, { onStatus, onHover: setOpen }, options)
				})
				// Se o chunk não chegar, fica o pôster.
				.catch(() => onStatus('failed'))
		},
		[button, onStatus],
	)
	const loadOnGesture = useCallback(() => load(), [load])

	useFirstGesture(button, mode === 'full', loadOnGesture)

	const toggle = () => {
		const next = !open
		setOpen(next)
		// Reduced-motion: o 3D só baixa quando o visitante pede o livro aberto (e não em economia de dados).
		if (mode === 'still' && next && !isLightNetwork()) load({ still: true, open: true })
	}
	useEffect(() => engine.current?.setOpen(open), [open, drawn])
	useEffect(() => () => engine.current?.destroy(), [])

	const state = !open ? 'closed' : mode === 'full' ? 'open' : 'open-static'
	// Sem 3D (modo leve, economia de dados ou falha), aberto é a troca de pôster; o aberto só baixa nessa hora. Com o
	// 3D a caminho, fica o fechado até o canvas cobrir.
	const openPoster = open && !drawn && !busy && mode !== 'full'

	return (
		<div data-grimoire="" data-grimoire-state={state} className={styles.box}>
			<button
				ref={setButton}
				type="button"
				aria-label={label}
				aria-pressed={open}
				aria-busy={busy || undefined}
				data-cursor-plain=""
				data-drawn={drawn ? '' : undefined}
				className={styles.book}
				onClick={toggle}
			>
				<Poster key={openPoster ? 'open' : 'closed'} pose={openPoster ? 'open' : 'closed'} />
			</button>
		</div>
	)
}
