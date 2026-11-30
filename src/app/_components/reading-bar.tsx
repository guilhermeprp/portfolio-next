// Decorativa: o progresso de leitura não acrescenta informação para quem usa leitor de tela.
export function ReadingBar(): React.JSX.Element {
	return <div aria-hidden="true" className="reading-bar" />
}
