import type { ProjectData } from './projects-data'

type Shot = Pick<ProjectData, 'base' | 'w' | 'h'>

// Print do projeto em AVIF com fallback WebP; w e h reais evitam layout shift.
// Quem usa decide quando montar: a imagem só baixa depois de entrar no DOM.
// Com lazy, o navegador adia o download até o print chegar perto da viewport.
export function ProjectShot({ base, w, h, alt, lazy }: Shot & { alt: string; lazy?: boolean }) {
	return (
		<picture>
			<source type="image/avif" srcSet={`/assets/image/applications/${base}-v1.avif`} />
			<img
				src={`/assets/image/applications/${base}-v1.webp`}
				width={w}
				height={h}
				alt={alt}
				loading={lazy ? 'lazy' : undefined}
				decoding="async"
				fetchPriority="low"
			/>
		</picture>
	)
}
