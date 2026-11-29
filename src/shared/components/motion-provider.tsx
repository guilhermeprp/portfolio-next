'use client';

import { LazyMotion, MotionConfig } from 'motion/react'

const loadFeatures = () => import('./motion-features').then((mod) => mod.default)

export default function MotionProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
	return (
		<MotionConfig reducedMotion="user">
			<LazyMotion features={loadFeatures} strict>
				{children}
			</LazyMotion>
		</MotionConfig>
	)
}
