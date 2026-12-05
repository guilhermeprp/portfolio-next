'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { isLightNetwork } from '@/shared/lib/may-animate'
import type { GrimoireEngine, GrimoireStatus } from './grimoire-engine'
import styles from './grimoire.module.css'

// full: 3D depois do primeiro gesto. light: economia de dados, rede lenta ou sem OffscreenCanvas/WebGL2 com GPU, só
// o pôster. still: reduced-motion, nada baixa na carga; ao acionar, o 3D desenha um quadro aberto parado.
type Mode = 'pending' | 'full' | 'light' | 'still'

const POSTER = '/assets/image/grimoire/grimoire-closed'
const POSTER_SIZES = '(min-width: 1024px) clamp(300px, 30vw, 440px), clamp(200px, 60vw, 280px)'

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

	const flat = mode !== 'full' || !drawn
	const state = !open ? 'closed' : mode === 'full' ? 'open' : 'open-static'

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
				<picture>
					<img
						src={`${POSTER}-560-v0.webp`}
						srcSet={`${POSTER}-280-v0.webp 280w, ${POSTER}-560-v0.webp 560w`}
						sizes={POSTER_SIZES}
						width={560}
						height={560}
						alt=""
						decoding="async"
						fetchPriority="low"
						className={`${styles.poster} ${open && flat ? styles.posterOpen : ''}`}
					/>
				</picture>
			</button>
		</div>
	)
}
