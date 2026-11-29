'use client'

import { useEffect } from 'react'

export default function PreLoaderSignal(): null {
  useEffect(() => {
    (window as typeof window & { __plH?: number }).__plH = 1
    window.dispatchEvent(new Event('pl:hydrated'))
  }, [])
  return null
}
