'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Magnetic from '@/shared/components/magnetic'
import { HTML_LANG, LANG_COOKIE, LANG_COOKIE_MAX_AGE, LOCALES, NATIVE_NAME, type Locale } from '@/language/config'
import { Flag } from './flags'

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--red)'

const remember = (lang: Locale) => {
  document.cookie = `${LANG_COOKIE}=${lang}; Path=/; Max-Age=${LANG_COOKIE_MAX_AGE}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`
}

// Disclosure: os links ficam sempre no HTML (crawlable); fechado, o menu só fica invisível.
export default function LanguageSwitch({ current, label }: { current: Locale; label: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(e) => {
        // relatedTarget nulo = clique fora ou em área não focável (Safari não foca links): o pointerdown cuida disso.
        if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <noscript>
        <style>{'.lang-menu{visibility:visible!important;opacity:1!important;transform:none!important}'}</style>
      </noscript>
      <Magnetic>
        <div>
          <button
            ref={button}
            type="button"
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={`${label}: ${NATIVE_NAME[current]}`}
            onClick={() => setOpen((v) => !v)}
            className={`flex min-h-11 min-w-11 items-center justify-center rounded-sm p-2 ${FOCUS}`}
          >
            <Flag lang={current} />
          </button>
        </div>
      </Magnetic>
      <ul
        id={menuId}
        className={`lang-menu absolute right-0 top-full mt-1 min-w-40 origin-top-right rounded-md border border-white/15 bg-(--black) py-1 shadow-lg transition-[opacity,transform,visibility] duration-150 motion-reduce:transition-none ${
          open ? 'visible opacity-100 scale-100' : 'invisible opacity-0 scale-95'
        }`}
      >
        {LOCALES.map((lang) => {
          const active = lang === current
          return (
            <li key={lang}>
              {/* <a> de propósito: navegação completa, para o script do pre-loader rodar de novo no documento novo */}
              <a
                href={`/${lang}`}
                hrefLang={HTML_LANG[lang]}
                lang={HTML_LANG[lang]}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => {
                  setOpen(false)
                  if (active) return e.preventDefault()
                  remember(lang)
                }}
                className={`flex min-h-11 items-center gap-3 px-4 ${FOCUS} ${active ? 'font-semibold text-(--red)' : ''}`}
              >
                <Flag lang={lang} />
                <span className="flex-1">{NATIVE_NAME[lang]}</span>
                {active && <span aria-hidden="true">✓</span>}
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
