'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { preload } from 'react-dom'
import { isLightNetwork } from '@/shared/lib/may-animate'
import type { GrimoireEngine, GrimoireStatus } from './grimoire-engine'
import styles from './grimoire.module.css'

// full: o 3D baixa no primeiro gesto e o clique dispara o feitiço. light: economia de dados, rede lenta ou sem
// OffscreenCanvas/WebGL2 com GPU, só o pôster. still: reduced-motion, nada baixa na carga; ao acionar, o 3D desenha um
// quadro aberto parado.
type Mode = 'pending' | 'full' | 'light' | 'still'

// Pôsteres gerados do modelo (scripts/grimoire-poster.mjs), no enquadramento da caixa: o 1º quadro do canvas cai em
// cima deles sem salto. Ao gerar de novo, suba a versão da pose (cache de 1 ano em public/assets).
const POSTER_VERSION = { closed: 'v2', open: 'v2' } as const
const POSTER_SIZES = '(min-width: 1024px) clamp(300px, 30vw, 440px), clamp(200px, 60vw, 280px)'

// O pôster fechado é o LCP da página (o maior elemento da primeira dobra). Ele precisa pintar no primeiro paint, junto
// com o texto: se pintar depois, o Lighthouse soma ao LCP simulado o JS que roda nesse meio-tempo. Por isso é pedido
// no <head> com prioridade alta e decodificado de forma síncrona. O aberto só baixa no clique, sem pressa.
function Poster({ pose }: { pose: 'closed' | 'open' }): React.JSX.Element {
	const file = (size: number, format: string) =>
		`/assets/image/grimoire/grimoire-${pose}-${size}-${POSTER_VERSION[pose]}.${format}`
	const srcSet = (format: string) => `${file(280, format)} 280w, ${file(560, format)} 560w`
	const lcp = pose === 'closed'
	if (lcp)
		preload(file(560, 'avif'), {
			as: 'image',
			type: 'image/avif',
			imageSrcSet: srcSet('avif'),
			imageSizes: POSTER_SIZES,
			fetchPriority: 'high',
		})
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
				decoding={lcp ? 'sync' : 'async'}
				fetchPriority={lcp ? 'high' : 'auto'}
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
// botão. É uma pré-carga, para o clique abrir rápido. Rolar não conta: o three não baixa para quem só passa pela
// página (nem para o Lighthouse).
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
// depois do primeiro gesto, num worker, e cobre o pôster quando o primeiro quadro está pronto. Com animação, o livro
// só abre no clique (ou Enter, Espaço, toque): o feitiço roda uma vez e o livro fecha sozinho. Cliques durante o
// feitiço são ignorados (aria-busy).
export default function Grimoire({ label }: { label: string }): React.JSX.Element {
	const [button, setButton] = useState<HTMLButtonElement | null>(null)
	const detected = useSyncExternalStore(subscribeMotion, detectMode, () => 'pending' as const)
	// Sem WebGL2 com GPU, o worker avisa 'failed' e o livro passa ao modo leve.
	const [failed, setFailed] = useState(false)
	const mode: Mode = failed ? 'light' : detected
	// Aberto: no feitiço (full) ou o quadro/pôster aberto (still, light).
	const [open, setOpen] = useState(false)
	const [busy, setBusy] = useState(false)
	const [drawn, setDrawn] = useState(false)
	const engine = useRef<GrimoireEngine | null>(null)
	// Clique antes do motor chegar: o feitiço sai assim que ele montar.
	const castPending = useRef(false)

	const onStatus = useCallback((status: GrimoireStatus) => {
		setBusy(false)
		setDrawn(status === 'drawn')
		if (status === 'failed') setFailed(true)
	}, [])

	const onSpellEnd = useCallback(() => setOpen(false), [])

	const loading = useRef(false)
	const load = useCallback(
		(options: { still?: boolean; open?: boolean } = {}) => {
			if (!button || loading.current) return
			loading.current = true
			setBusy(true)
			import('./grimoire-engine')
				.then(({ mountGrimoire }) => {
					engine.current = mountGrimoire(button, styles.canvas, { onStatus, onSpellEnd }, options)
					if (castPending.current) engine.current.cast()
					castPending.current = false
				})
				// Se o chunk não chegar, fica o pôster.
				.catch(() => onStatus('failed'))
		},
		[button, onStatus, onSpellEnd],
	)
	const loadOnGesture = useCallback(() => load(), [load])

	useFirstGesture(button, mode === 'full', loadOnGesture)

	const casting = mode === 'full' && open
	const cast = () => {
		setOpen(true)
		if (engine.current) return engine.current.cast()
		castPending.current = true
		load()
	}
	const onClick = () => {
		if (casting) return
		if (mode === 'full') return cast()
		const next = !open
		setOpen(next)
		// Reduced-motion: o 3D só baixa quando o visitante pede o livro aberto (e não em economia de dados).
		if (mode === 'still' && next && !isLightNetwork()) load({ still: true, open: true })
	}
	useEffect(() => {
		if (mode === 'still') engine.current?.setOpen(open)
	}, [mode, open, drawn])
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
				aria-busy={busy || casting || undefined}
				data-cursor-plain=""
				data-drawn={drawn ? '' : undefined}
				className={styles.book}
				onClick={onClick}
			>
				<Poster key={openPoster ? 'open' : 'closed'} pose={openPoster ? 'open' : 'closed'} />
			</button>
		</div>
	)
}
