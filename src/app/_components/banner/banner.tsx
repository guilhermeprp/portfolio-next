import type { Dictionary } from '@/language/dictionaries'
import Grimoire from './grimoire'
import HeroMist from './hero-mist'
import HeroTitle from './hero-title'
import styles from './banner.module.css'

export default function Banner({ t }: { t: Dictionary['banner'] }): React.JSX.Element {
	return (
		<section id="home" aria-labelledby="hero-title" className={styles.hero}>
			{/* Mesma célula da grade do fundo (o menu fixo fica acima, em z-20). O respiro de cima (maior que o menu fixo) e o de baixo (indicador de rolagem) fazem a seção crescer em telas baixas, em vez de o título passar por baixo deles. No celular, o grimório fica abaixo do título; no desktop, o título vai para a esquerda e o grimório para a direita. O bloco do título fica intacto: a névoa e a luz da varinha se guiam por ele. */}
			<div
				className={`${styles.content} relative z-10 col-start-1 row-start-1 flex flex-col items-center justify-center gap-8 px-4 pt-28 pb-24 lg:flex-row lg:justify-between lg:pr-[6vw] lg:pl-[7vw]`}
			>
				<div className="w-max max-w-full lg:max-w-[52vw]">
					<p className="mb-3 text-sm uppercase tracking-[0.2em] opacity-80">{t.name}</p>
					<HeroTitle t={t} />
				</div>
				<Grimoire label={t.grimoire.label} />
			</div>

			<div className={`${styles.media} col-start-1 row-start-1 grid`}>
				<HeroMist />
			</div>

			<a href="#about" className={styles.scroll}>
				<span className="sr-only">{t.scrollDown}</span>
				<span aria-hidden="true" className={styles.shape}>
					<span className={styles.dot} />
				</span>
			</a>
		</section>
	)
}
