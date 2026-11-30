import type { Dictionary } from '@/language/dictionaries'
import HeroVideo from './hero-video'
import styles from './banner.module.css'

export default function Banner({ t }: { t: Dictionary['banner'] }): React.JSX.Element {
	return (
		<section
			id="home"
			aria-labelledby="hero-title"
			className="relative grid min-h-svh grid-cols-[minmax(0,1fr)] overflow-hidden bg-[radial-gradient(ellipse_at_30%_20%,hsl(345_55%_14%),var(--black)_70%)] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-[5] after:h-40 after:bg-linear-to-t after:from-(--black) after:to-transparent"
		>
			{/* Mesma célula da grade do vídeo (sem eventos de ponteiro: a camada cobre o menu fixo). O respiro de cima (maior que o menu fixo) e o de baixo (indicador de rolagem) fazem a seção crescer em telas baixas, em vez de o título passar por baixo deles. */}
			<div className="pointer-events-none relative z-10 col-start-1 row-start-1 flex items-center justify-center px-4 pt-28 pb-24">
				<div className="w-max max-w-full">
					<p className="mb-3 text-sm uppercase tracking-[0.2em] opacity-80">{t.name}</p>
					<h1
						id="hero-title"
						className="text-[clamp(2.25rem,9vw,4.5rem)] leading-none text-balance font-(family-name:--font-lora)"
					>
						<b>
							{t.titleBefore}
							<span className="highlight">{t.titleHighlight}</span>
							{t.titleAfter}
						</b>
						<span className="mt-4 block text-[0.45em] font-normal leading-tight tracking-wide opacity-90">
							{t.subtitle}
						</span>
					</h1>
				</div>
			</div>

			<div className="col-start-1 row-start-1 grid">
				<HeroVideo />
			</div>

			<a href="#projects" className={styles.scroll}>
				<span className="sr-only">{t.scrollDown}</span>
				<span aria-hidden="true" className={styles.shape}>
					<span className={styles.dot} />
				</span>
			</a>
		</section>
	)
}
