import { expect, test } from '@playwright/test'
import { Group } from 'three/src/objects/Group.js'
import { poseGrimoire, shakeGrimoire } from '../src/app/_components/banner/grimoire-pose'

// Teste de unidade, sem navegador: a pose do grimório não pode acumular nada entre os quadros nem entre os feitiços.
const createBook = () => ({ root: new Group(), cover: new Group(), spine: new Group() })

const snapshot = ({ root, cover, spine }: ReturnType<typeof createBook>) => [
	...root.position.toArray(),
	...root.rotation.toArray().slice(0, 3),
	...cover.position.toArray(),
	...cover.rotation.toArray().slice(0, 3),
	...spine.scale.toArray(),
]

test('depois de 5 feitiços com tremor, o livro fechado volta exatamente à pose de repouso', () => {
	const book = createBook()
	poseGrimoire(book, 0)
	const rest = snapshot(book)
	for (let spell = 0; spell < 5; spell++)
		for (let frame = 0; frame <= 300; frame++) {
			// Abre, fica aberto tremendo e fecha: a pose de cada quadro vem da anterior mais o tremor.
			const p = Math.min(1, Math.sin((Math.PI * frame) / 300) * 1.4)
			poseGrimoire(book, p)
			shakeGrimoire(book, frame / 300)
		}
	poseGrimoire(book, 0)
	snapshot(book).forEach((value, i) => expect(value).toBeCloseTo(rest[i] as number, 9))
})
