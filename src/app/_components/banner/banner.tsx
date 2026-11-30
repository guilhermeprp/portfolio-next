import type { Dictionary } from '@/language/dictionaries'
import HeroVideo from './hero-video'

export default function Banner({ t }: { t: Dictionary['banner'] }): React.JSX.Element {
	return (
		<section
			id="home"
			aria-labelledby="hero-title"
			className="relative h-svh overflow-hidden bg-[radial-gradient(ellipse_at_30%_20%,hsl(345_55%_14%),var(--black)_70%)] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-[5] after:h-40 after:bg-linear-to-t after:from-(--black) after:to-transparent"
		>
			<div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-max max-w-[calc(100vw-2rem)]">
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

			<HeroVideo />

			<a
				href="#projects"
				className="absolute bottom-6 left-1/2 z-10 flex size-11 -translate-x-1/2 items-center justify-center rounded-full border border-white/30 text-xl motion-safe:animate-bounce"
			>
				<span className="sr-only">{t.scrollDown}</span>
				<span aria-hidden="true">↓</span>
			</a>
		</section>
	)
}
