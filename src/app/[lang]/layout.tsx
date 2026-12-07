import type { Metadata, Viewport } from 'next'
import { Roboto } from 'next/font/google'
import { notFound } from 'next/navigation'
import '../globals.css'
import PreLoader from '@/shared/components/pre-loader/pre-loader'
import { DotCursor } from '@/shared/components/cursor/dot-cursor'
import PreLoaderSignal from '@/shared/components/pre-loader/pre-loader-signal'
import { HTML_LANG, hasLocale, localeParams } from '@/language/config'
import { cinzelDisplay, lora, robotoBlack } from '@/shared/fonts'
import { buildMetadata } from '@/shared/seo/metadata'

const roboto = Roboto({ weight: '400', subsets: ['latin'] })
type Props = { children: React.ReactNode; params: Promise<{ lang: string }> }

export const dynamicParams = false
export const generateStaticParams = localeParams

export const viewport: Viewport = { themeColor: '#050505', colorScheme: 'dark' }

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
	const { lang } = await params
	if (!hasLocale(lang)) notFound()
	return buildMetadata(lang)
}

export default async function LangLayout({ children, params }: Props) {
	const { lang } = await params
	if (!hasLocale(lang)) notFound()
	return (
		<html
			lang={HTML_LANG[lang]}
			className={`${lora.variable} ${robotoBlack.variable} ${cinzelDisplay.variable}`}
			suppressHydrationWarning
		>
			<body className={roboto.className}>
				<PreLoader />
				<div className="pl-stage">{children}</div>
				<DotCursor />
				<PreLoaderSignal />
			</body>
		</html>
	)
}
