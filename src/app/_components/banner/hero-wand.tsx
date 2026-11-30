'use client'
import { useEffect } from 'react'
import { castWandSpell } from './wand-spell'

// Liga o feitiço da varinha no título do hero. Não desenha nada: o título já vem pronto do servidor.
export default function HeroWand(): null {
	useEffect(() => {
		const heading = document.getElementById('hero-title')
		return heading ? castWandSpell(heading) : undefined
	}, [])
	return null
}
