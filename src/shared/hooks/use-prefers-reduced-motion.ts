import { useMediaQuery } from './use-media-query'

// Diferente do useReducedMotion do motion, é seguro na hidratação e re-renderiza quando a preferência muda.
export const usePrefersReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)')
