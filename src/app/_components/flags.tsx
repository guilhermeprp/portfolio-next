import type { Locale } from '@/language/config'

const common = {
  width: 27,
  height: 18,
  viewBox: '0 0 30 20',
  'aria-hidden': true,
  focusable: false,
  className: 'block rounded-[2px]',
} as const

const FLAGS: Record<Locale, () => React.JSX.Element> = {
  pt: () => (
    <svg {...common}>
      <rect width="30" height="20" fill="#009c3b" />
      <path d="M15 2 28 10 15 18 2 10z" fill="#ffdf00" />
      <circle cx="15" cy="10" r="4.6" fill="#002776" />
      <path d="M10.6 9a8.6 8.6 0 0 1 8.9 2" stroke="#fff" strokeWidth=".9" fill="none" />
    </svg>
  ),
  en: () => (
    <svg {...common} preserveAspectRatio="none">
      <rect width="30" height="20" fill="#fff" />
      <path
        d="M0 .77h30M0 3.85h30M0 6.92h30M0 10h30M0 13.08h30M0 16.15h30M0 19.23h30"
        stroke="#b22234"
        strokeWidth="1.54"
      />
      <rect width="12" height="10.77" fill="#3c3b6e" />
    </svg>
  ),
}

export function Flag({ lang }: { lang: Locale }) {
  return FLAGS[lang]()
}
