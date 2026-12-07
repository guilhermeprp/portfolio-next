type NetworkInformation = { saveData?: boolean; effectiveType?: string }

// Enfeites animados (névoa, grimório) só rodam sem reduced-motion, sem economia de dados e fora de rede 2g/3g.
export function mayAnimate(): boolean {
	if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return false
	return !isLightNetwork()
}

// Economia de dados ou rede 2g/3g: o visitante não deve pagar por enfeite pesado.
export function isLightNetwork(): boolean {
	const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection
	if (connection?.saveData) return true
	return Boolean(connection?.effectiveType && ['slow-2g', '2g', '3g'].includes(connection.effectiveType))
}
