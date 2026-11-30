import { useCallback, useSyncExternalStore } from 'react'

// No servidor e na hidratação vale false, então não há mismatch; o valor real entra logo após a montagem e acompanha mudanças.
export function useMediaQuery(query: string) {
	const subscribe = useCallback(
		(onChange: () => void) => {
			const media = window.matchMedia(query)
			media.addEventListener('change', onChange)
			return () => media.removeEventListener('change', onChange)
		},
		[query],
	)
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia(query).matches,
		() => false,
	)
}
