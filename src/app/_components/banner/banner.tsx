import type { Dictionary } from '@/language/dictionaries'
import HeroMist from './hero-mist'
import HeroTitle from './hero-title'
import styles from './banner.module.css'

export default function Banner({
	t,
	cursorLabel,
}: {
	t: Dictionary['banner']
	cursorLabel: string
}): React.JSX.Element {
	return (
		<section id="home" aria-labelledby="hero-title" className={styles.hero}>
			{/* Mesma célula da grade do fundo (o menu fixo fica acima, em z-20). O respiro de cima (maior que o menu fixo) e o de baixo (indicador de rolagem) fazem a seção crescer em telas baixas, em vez de o título passar por baixo deles. No desktop, o título vai para a esquerda e deixa a direita para a névoa. */}
			<div
				className={`${styles.content} relative z-10 col-start-1 row-start-1 flex items-center justify-center px-4 pt-28 pb-24 lg:justify-start lg:pl-[7vw]`}
			>
				<div className="w-max max-w-full lg:max-w-[52vw]">
					<p className="mb-3 text-sm uppercase tracking-[0.2em] opacity-80">{t.name}</p>
					<HeroTitle t={t} />
				</div>
			</div>

			<div className={`${styles.media} col-start-1 row-start-1 grid`}>
				<HeroMist />
			</div>

			<a href="#about" data-cursor-label={cursorLabel} className={styles.scroll}>
				<span className="sr-only">{t.scrollDown}</span>
				<span aria-hidden="true" className={styles.shape}>
					<span className={styles.dot} />
				</span>
			</a>
		</section>
	)
}
