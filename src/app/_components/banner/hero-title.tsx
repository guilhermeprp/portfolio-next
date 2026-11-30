import { Fragment } from 'react'
import type { Dictionary } from '@/language/dictionaries'
import HeroWand from './hero-wand'
import styles from './hero-title.module.css'
import { pickDotLetter, splitTitle } from './split-title'

// Título do hero com o feitiço da varinha (wand-spell.ts). Ver hero-title.module.css.
export default function HeroTitle({ t }: { t: Dictionary['banner'] }): React.JSX.Element {
	const words = splitTitle(t)
	const dotLetter = pickDotLetter(words)
	return (
		<>
			<h1
				id="hero-title"
				className={`${styles.heading} text-[clamp(2.25rem,9vw,4.5rem)] leading-none text-balance font-(family-name:--font-lora)`}
			>
				<b className={styles.title} data-wand-title="">
					{/* O texto real existe uma vez só (aqui, para leitores de tela e SEO); as letras animadas são desenhadas por CSS (data-c) e não entram no textContent. */}
					<span className="sr-only">
						{t.titleBefore}
						{t.titleHighlight}
						{t.titleAfter}
					</span>
					<span aria-hidden="true">
						{words.map((word, i) => (
							<Fragment key={word.start}>
								{i > 0 && ' '}
								<span
									className={word.highlight ? `${styles.word} highlight` : styles.word}
									data-w={word.text}
									style={{ '--ws': word.start, '--wn': word.letters.length } as React.CSSProperties}
								>
									{word.letters.map(({ char, index }) => (
										<span
											key={index}
											data-c={char}
											data-dot={index === dotLetter ? '' : undefined}
											style={{ '--i': index } as React.CSSProperties}
										>
											{/* A estrela é filha da letra: acompanha o título em qualquer largura e na saída do hero. */}
											{index === dotLetter && (
												<span className={styles.pip} data-wand-pip="">
													<i />
													<i />
												</span>
											)}
										</span>
									))}
								</span>
							</Fragment>
						))}
					</span>
				</b>
				<span
					data-wand-sub=""
					className={`${styles.subtitle} mt-4 block text-[0.45em] font-normal leading-tight tracking-wide opacity-90`}
				>
					{t.subtitle}
				</span>
			</h1>
			<HeroWand />
		</>
	)
}
