import { useId } from 'react'

// Brasão do site: torre do mago num escudo, com lua e estrela. Decorativo, parado, branco via currentColor.
// `full` leva o listel arqueado "Guilherme P." (texto já em path, sem depender de fonte); `compact` é só o escudo.
const TINT = 0.2
const FULL_BOX = '0 0 100 120'
const SHIELD_BOX = '14 4 72 94'

const SHIELD = 'M18 8H82V48C82 72 68 86 50 94C32 86 18 72 18 48Z'
const INNER = 'M23 13H77V48C77 69 65 81 50 88.5C35 81 23 69 23 48Z'

// Estrelas de 4 pontas do divisor do site, já calculadas: (50, 17, r 5.5) e (68, 30, r 4.5).
const STARS =
	'M50 11.5L51.2 15.8L55.5 17L51.2 18.2L50 22.5L48.8 18.2L44.5 17L48.8 15.8Z' +
	'M68 25.5L69 29L72.5 30L69 31L68 34.5L67 31L63.5 30L67 29Z'

const LISTEL = {
	band: 'M18 90A77 77 0 0 0 82 90L87.8 102.8A91 91 0 0 1 12.2 102.8Z',
	tails:
		'M15.9 94.6L7.3 90.6L8 98.7L1.5 103.4L13.2 108.7L12.2 102.8ZM84.1 94.6L92.7 90.6L92 98.7L98.5 103.4L86.8 108.7L87.8 102.8Z',
	folds: 'M12.2 102.8L13.2 108.7L10.1 107.3ZM87.8 102.8L86.8 108.7L89.9 107.3Z',
	// "Guilherme P." em Pirata One, curvado ao longo da faixa.
	text: 'M27.2 104.1l.4-.1.4-1.3q.2-.7-.2-.9v-.2l1.2-.3q.2.1.4.4l.1.5-.7 2.3q0 .1-1.3.2-1.2.2-1.5.1-.2-.1-.4-.6-.2-.6-.1-1.2l1.5-5.6 1.4-.1q1.3-.2 1.5-.1v1.1q0 .5.1.7.1.2.4.3l-.1.2-1.5.3q-.2 0-.2-.9 0-1-.1-1h-.2l-1.5 5.2q-.2.8.4 1zm4.3.3q-.1.3 0 .5.2.2.4.2.2.1.4 0l.7-3.3q.2-.7-.3-.8l.1-.3 1.2-.4.4.5.1.4-.8 3.6q-.1.3 0 .6.1.3.3.4v.2l-1.3.4-.4-.4-.1-.4-1.5.4v-.1q-.1 0-.2-.2l-.2-.3q-.3-.4-.2-.9l.7-3.2q.1-.6-.4-.8l.1-.2 1.3-.4q.2.1.3.4.2.2.1.4l-.7 3.7zm5.4-2.8l-.6 3.8q-.1.7.3.8v.3l-1.2.4q-.3-.1-.4-.4l-.2-.4.7-3.8q.1-.7-.3-.8v-.3l1.2-.4q.2.1.4.4l.1.4zm-1.1-2.3l.1-.6q0-.1.5-.2h.5q.1 0 .2.2l.1.4-.1.8-1.1.2q-.1-.1-.1-.3l-.1-.5zm3.9.6l-.8 5.9q-.1.6.3.8v.2l-1.2.5q-.2-.1-.3-.4-.2-.2-.2-.4l.8-6q.1-.6-.3-.8v-.2l1.2-.5.4.4q.2.3.1.5zm.5 6.9l.5-5.3q0-.3-.1-.4-.1-.2-.3-.2v-.3l2.6-1.1.2.3-.3.2q-.3.1-.4.3-.4.4-.4.9l-.1.9q1.2-.5 1.4-.4.3 0 .6.4.2.5.2 1l-.3 3.2q-.1.6.5.8l-.1.2-1.2.5-.4-.3q-.2-.3-.2-.5l.3-3.1q.1-1-.3-1.2-.1-.1-.5-.1l-.4 3.5q0 .7.4.8v.2l-1.2.5-.4-.3q-.2-.3-.1-.5zm7.7-4.9l.3.2.4.5q.2.3.2.6v1.8q-.1.2-.6.4l-1.2.5-.6.1q0 .8.7 1.1l.9.1v.3l-1.9.5q-.4 0-.7-.5-.3-.4-.3-1l.1-3.7 1.3-.5 1.4-.4zm-.4 1.7l-.1-.5q-.2-.2-.4-.2l-.5.1v2.5q.9-.2 1-1.1v-.8zm1.9-.8v-.2l1.2-.7q0 .1.1.1l.3.2q.2.2.2.4.1 0 .5-.4l.6-.3q.3 0 .7.4.3.5.3.9v.5l-1.1.7-.2-.2q0-.9-.2-1-.2-.2-.6-.2l.1 3.5q0 .7.4.7v.3l-1.1.6-.4-.3q-.2-.2-.2-.4l-.1-3.6q0-.5-.2-.7-.1-.3-.3-.3zm5 4.5l-.3-3.7-.2-.6q-.2-.2-.4-.2v-.2l1.1-.8.5.3q.2.1.2.3l.3-.2q.8-.5 1-.5.2-.1.4.1.3.2.4.5 0-.1.4-.3.8-.5 1-.5.4-.1.7.4.3.4.4.8l.2 3.3q.1.6.6.6l.1.3-1.2.7-.4-.3q-.3-.2-.3-.4l-.2-3.2q-.1-.7-.3-.9-.2-.2-.5-.2l-.3.1.3 3.4q0 .6.6.7v.2l-1.1.8q-.3-.1-.5-.3-.2-.2-.2-.4l-.3-3.1q-.1-1.3-.7-1.2l-.4.1.3 3.4q.1.7.5.7v.3l-1 .7q-.3-.1-.5-.3-.2-.2-.2-.4zm9-6.5l.8.6q.2.2.3.5l.2 1.8q.1.2-.5.6l-1 .6-.5.2q.1.9.8 1l.9-.1v.3l-1.7.9q-.4 0-.8-.4-.4-.4-.5-1l-.5-3.6 1.1-.7 1.4-.7zm-.2 1.8q0-.3-.2-.5-.1-.2-.4-.1-.2 0-.4.2l.4 2.5q.9-.5.8-1.3l-.2-.8zm5.2-4.2q1-1 1.1-1 .2-.1.7.3.4.3.5.7l.8 3.2q0 .1-.7.6l-1.3.9.5 1.6q.1.1.4.1v.3l-1.9 1.4-.2-.3q.2 0 .3-.3.2-.4 0-.9l-1.3-5.5q-.1-.6-.6-.6v-.2l.9-.9.5.2.3.4zm.5.2q-.2 0-.4.2l.9 3.8.6-.3q.2-.3.2-.5l-.6-2.6q-.2-.7-.7-.6zm4.5 5.6l-.1-.6q-.1 0 .3-.3l.5-.3q.1-.1.2.1.2.1.3.3l.2.8-.8.6-.3-.1q-.2-.2-.3-.5z',
}

// `variant="full"` (404) mostra o brasão completo; `compact` (rodapé) só o escudo, com traço mais grosso para aguentar o tamanho pequeno.
export function Crest({
	variant,
	className,
}: {
	variant: 'full' | 'compact'
	className?: string
}): React.JSX.Element {
	const compact = variant === 'compact'
	const clip = useId()
	return (
		<svg
			viewBox={compact ? SHIELD_BOX : FULL_BOX}
			className={className}
			aria-hidden="true"
			focusable="false"
			fill="none"
			stroke="currentColor"
			strokeLinejoin="round"
		>
			<clipPath id={clip}>
				<path d={SHIELD} />
			</clipPath>
			<path
				d="M18 74Q50 64 82 74V100H18Z"
				fill="currentColor"
				fillOpacity={TINT}
				stroke="none"
				clipPath={`url(#${clip})`}
			/>
			<g strokeWidth={compact ? 2.2 : 1.5}>
				<path d="M41.5 43H58.5L61 78H39Z" fill="currentColor" fillOpacity={TINT} />
				<path d="M37 39H63V43H37ZM35.5 39C42 36.5 46 31 50 22C54 31 58 36.5 64.5 39Z" fill="currentColor" />
				{!compact && <path d="M40.6 55H59.4M40 66H60" strokeWidth="0.9" />}
			</g>
			<path
				d="M47 56V50A3 3 0 0 1 53 50V56ZM45.5 78V71A4.5 4.5 0 0 1 54.5 71V78Z"
				fill="currentColor"
				stroke="none"
			/>
			<path d={STARS} fill="currentColor" stroke="none" />
			<path d="M33.5 24A7 7 0 1 0 33.5 36A5.5 5.5 0 1 1 33.5 24Z" fill="currentColor" stroke="none" />
			{!compact && <path d={INNER} strokeWidth="0.9" />}
			<path d={SHIELD} strokeWidth={compact ? 4.5 : 2.4} />
			{!compact && (
				<g strokeWidth="1.2">
					<path d={LISTEL.tails} fill="currentColor" fillOpacity={TINT} />
					<path d={LISTEL.folds} fill="currentColor" fillOpacity={TINT} />
					<path d={LISTEL.band} strokeWidth="1.3" />
					<path d={LISTEL.text} fill="currentColor" stroke="none" />
				</g>
			)}
		</svg>
	)
}
