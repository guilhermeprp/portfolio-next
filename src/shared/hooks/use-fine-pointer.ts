import { useSyncExternalStore } from 'react'

const QUERY = '(hover: hover) and (pointer: fine)'

const subscribe = (onChange: () => void) => {
	const media = window.matchMedia(QUERY)
	media.addEventListener('change', onChange)
	return () => media.removeEventListener('change', onChange)
}

// No servidor e na hidratação vale false (toque), então não há mismatch; o valor real entra logo após a montagem.
export function useFinePointer() {
	return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)
}
