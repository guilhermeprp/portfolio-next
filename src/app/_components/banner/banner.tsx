import { Lora } from 'next/font/google'
import type { Dictionary } from '@/language/dictionaries'
import HeroVideo from './hero-video'

const lora = Lora({ subsets: ['latin'] })

export default function Banner({ t }: { t: Dictionary['banner'] }): React.JSX.Element {
	return (
		<section
			id="home"
			aria-labelledby="hero-title"
			className="relative opacity-100 h-screen overflow-hidden bg-[radial-gradient(ellipse_at_30%_20%,hsl(345_55%_14%),var(--black)_70%)]"
		>
			<div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-max max-w-[calc(100vw-2rem)] opacity-100">
				<p>{t.name}</p>
				<h1
					id="hero-title"
					className={`text-[clamp(2.25rem,9vw,4.5rem)] leading-none text-balance ${lora.className}`}
				>
					<b>
						{t.titleBefore}
						<span className="hightlight">{t.titleHighlight}</span>
						{t.titleAfter}
					</b>
					<br />
					<b>{t.subtitle}</b>
				</h1>
			</div>

			<HeroVideo />

			<svg aria-hidden="true" className="z-10" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 320">
				<path
					fill="#0099ff"
					fillOpacity="1"
					d="M0,256L60,224C120,192,240,128,360,106.7C480,85,600,107,720,138.7C840,171,960,213,1080,229.3C1200,245,1320,235,1380,229.3L1440,224L1440,320L1380,320C1320,320,1200,320,1080,320C960,320,840,320,720,320C600,320,480,320,360,320C240,320,120,320,60,320L0,320Z"
				></path>
			</svg>
		</section>
	)
}
