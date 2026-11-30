import { useMediaQuery } from './use-media-query'

// Seguro na hidratação (começa em false no servidor) e re-renderiza quando a preferência muda.
export const usePrefersReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)')
