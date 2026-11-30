'use client'

import { useEffect, useRef } from 'react'

// Posters sem extensão: AVIF (preferido) e WebP (fallback). Celular recebe o recorte vertical (544x960); tablet e PC, o 720p. O poster é o frame 0 de cada vídeo.
const MEDIA = {
	mobile: {
		poster: '/assets/video/hero-mobile-poster-v1',
		webm: '/assets/video/hero-mobile-v1.webm',
		mp4: '/assets/video/hero-mobile-v1.mp4',
	},
	desktop: {
		poster: '/assets/video/hero-720-poster-v1',
		webm: '/assets/video/hero-720-v1.webm',
		mp4: '/assets/video/hero-720-v1.mp4',
	},
}
const DESKTOP_QUERY = '(min-width: 768px)'

type NetworkInformation = { saveData?: boolean; effectiveType?: string }

const LAYER = 'absolute inset-0 size-full object-cover'

// O poster (frame 0) vem no HTML do servidor. O vídeo é só enfeite: só carrega sem reduced-motion,
// sem economia de dados, em conexão boa, depois do `load` e depois que o pre-loader sai da tela.
// Quando o primeiro frame do vídeo é apresentado, poster e vídeo trocam de opacidade juntos (sem flash).
export default function HeroVideo(): React.JSX.Element {
	const wrapperRef = useRef<HTMLDivElement>(null)
	const videoRef = useRef<HTMLVideoElement>(null)

	useEffect(() => {
		const wrapper = wrapperRef.current
		const video = videoRef.current
		if (!wrapper || !video) return

		let cancelled = false
		let observer: IntersectionObserver | undefined
		let idleId: number | undefined
		let timerId: ReturnType<typeof setTimeout> | undefined
		let frameId: number | undefined
		let onError: (() => void) | undefined

		const start = () => {
			if (cancelled) return
			if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return
			const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection
			if (connection?.saveData) return
			if (connection?.effectiveType && ['slow-2g', '2g', '3g'].includes(connection.effectiveType)) return

			const sources = window.matchMedia(DESKTOP_QUERY).matches ? MEDIA.desktop : MEDIA.mobile

			// O que vier primeiro (primeiro frame apresentado ou `playing`) revela o vídeo.
			const reveal = () => {
				wrapper.dataset.playing = ''
			}
			if (video.requestVideoFrameCallback) frameId = video.requestVideoFrameCallback(reveal)
			video.addEventListener('playing', reveal, { once: true })
			// Se o navegador diz aceitar AV1 mas falha ao decodificar, cai no MP4.
			onError = () => {
				if (cancelled || !video.src.endsWith('.webm')) return
				video.src = sources.mp4
				video.play().catch(() => {})
			}
			video.addEventListener('error', onError, { once: true })
			video.src = video.canPlayType('video/webm; codecs="av01.0.05M.08"') ? sources.webm : sources.mp4
			video.play().catch(() => {})

			observer = new IntersectionObserver(([entry]) => {
				if (entry.isIntersecting) video.play().catch(() => {})
				else video.pause()
			})
			observer.observe(video)
		}

		const schedule = () => {
			if ('requestIdleCallback' in window) idleId = window.requestIdleCallback(start, { timeout: 2000 })
			else timerId = setTimeout(start, 200)
		}

		// `load` e fim do pre-loader (o atributo data-pl some; em visitas sem pre-loader ele nunca existe).
		let loaded = document.readyState === 'complete'
		let preLoaderGone = !document.documentElement.hasAttribute('data-pl')
		const tryStart = () => {
			if (loaded && preLoaderGone) schedule()
		}
		const onLoad = () => {
			loaded = true
			tryStart()
		}
		const onPreLoaderDone = () => {
			preLoaderGone = true
			tryStart()
		}

		if (!loaded) window.addEventListener('load', onLoad, { once: true })
		if (!preLoaderGone) window.addEventListener('pl:done', onPreLoaderDone, { once: true })
		tryStart()

		return () => {
			cancelled = true
			window.removeEventListener('load', onLoad)
			window.removeEventListener('pl:done', onPreLoaderDone)
			if (idleId !== undefined) window.cancelIdleCallback(idleId)
			if (timerId !== undefined) clearTimeout(timerId)
			observer?.disconnect()
			if (frameId !== undefined) video.cancelVideoFrameCallback(frameId)
			if (onError) video.removeEventListener('error', onError)
		}
	}, [])

	return (
		<div ref={wrapperRef} aria-hidden="true" className="group relative z-0 min-w-dvw min-h-screen">
			<picture>
				<source media={DESKTOP_QUERY} srcSet={`${MEDIA.desktop.poster}.avif`} type="image/avif" />
				<source media={DESKTOP_QUERY} srcSet={`${MEDIA.desktop.poster}.webp`} type="image/webp" />
				<source srcSet={`${MEDIA.mobile.poster}.avif`} type="image/avif" />
				<img
					src={`${MEDIA.mobile.poster}.webp`}
					alt=""
					width={544}
					height={960}
					fetchPriority="high"
					decoding="async"
					className={`${LAYER} opacity-30 group-data-[playing]:opacity-0`}
				/>
			</picture>
			<video
				ref={videoRef}
				muted
				loop
				playsInline
				preload="none"
				disablePictureInPicture
				className={`${LAYER} opacity-0 group-data-[playing]:opacity-30`}
			/>
		</div>
	)
}
