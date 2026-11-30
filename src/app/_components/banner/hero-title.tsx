import { Fragment } from 'react'
import type { Dictionary } from '@/language/dictionaries'
import styles from './hero-title.module.css'
import { splitTitle } from './split-title'

// Título do hero com o feitiço "Traço da varinha" (CSS puro, sem JS de cliente). Ver hero-title.module.css.
export default function HeroTitle({ t }: { t: Dictionary['banner'] }): React.JSX.Element {
	const { words, total } = splitTitle(t)
	return (
		<h1
			id="hero-title"
			style={{ '--n': total } as React.CSSProperties}
			className={`${styles.heading} text-[clamp(2.25rem,9vw,4.5rem)] leading-none text-balance font-(family-name:--font-lora)`}
		>
			<b className={styles.title}>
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
									<span key={index} data-c={char} style={{ '--i': index } as React.CSSProperties} />
								))}
								<i />
							</span>
						</Fragment>
					))}
				</span>
			</b>
			<span
				className={`${styles.subtitle} mt-4 block text-[0.45em] font-normal leading-tight tracking-wide opacity-90`}
			>
				{t.subtitle}
			</span>
		</h1>
	)
}
