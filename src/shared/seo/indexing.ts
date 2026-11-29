import 'server-only'

// Só os deploys de preview da Vercel ficam fora dos buscadores; o build local segue indexável.
export const IS_INDEXABLE = process.env.VERCEL_ENV !== 'preview'
