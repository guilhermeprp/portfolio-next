import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { notFound } from 'next/navigation'
import { hasLocale, localeParams } from '@/language/config'
import { getDictionary } from '@/language/dictionaries'
import { SITE_URL } from '@/config/site'

export const alt = 'Guilherme Pimenta'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export const dynamicParams = false
export const generateStaticParams = localeParams

// Mesmas cores de globals.css e do fundo do banner, em hex (o Satori não lê hsl de forma confiável).
const COLORS = { black: '#050505', red: '#FB0442', white: '#F1E6FF', glow: '#37101A' }

export default async function OpengraphImage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const { banner, metadata } = getDictionary(lang)
  // O Satori descarta o espaço no fim de cada trecho; o espaço entre eles vem do columnGap.
  const title = [
    { text: banner.titleBefore, highlight: false },
    { text: banner.titleHighlight, highlight: true },
    { text: banner.titleAfter, highlight: false },
  ]
    .map((part) => ({ ...part, text: part.text.trim() }))
    .filter((part) => part.text)
  const font = await readFile(join(process.cwd(), 'src/assets/fonts/lora-700.woff'))

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          color: COLORS.white,
          fontFamily: 'Lora',
          backgroundImage: `radial-gradient(ellipse at 30% 20%, ${COLORS.glow}, ${COLORS.black} 70%)`,
        }}
      >
        <div style={{ display: 'flex', fontSize: 34 }}>{banner.name}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: '0.28em', rowGap: 4, fontSize: 72, lineHeight: 1.1 }}>
            {title.map(({ text, highlight }) => (
              <span key={text} style={{ color: highlight ? COLORS.red : undefined }}>{text}</span>
            ))}
          </div>
          <div style={{ fontSize: 48, lineHeight: 1.1 }}>{banner.subtitle}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ width: 160, height: 6, background: COLORS.red }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 30 }}>
            <span>{metadata.jobTitle}</span>
            <span>{new URL(SITE_URL).host}</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Lora', data: font, weight: 700, style: 'normal' }] },
  )
}
