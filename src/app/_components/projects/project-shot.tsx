import { PROJECTS } from './projects-data'

type Shot = Pick<(typeof PROJECTS)[number], 'base' | 'w' | 'h'>

// Print do projeto em AVIF com fallback WebP; w e h reais evitam layout shift.
// Quem usa decide quando montar: a imagem só baixa depois de entrar no DOM.
export function ProjectShot({ base, w, h, alt }: Shot & { alt: string }) {
	return (
		<picture>
			<source type="image/avif" srcSet={`/assets/image/applications/${base}-v1.avif`} />
			<img
				src={`/assets/image/applications/${base}-v1.webp`}
				width={w}
				height={h}
				alt={alt}
				decoding="async"
				fetchPriority="low"
			/>
		</picture>
	)
}
