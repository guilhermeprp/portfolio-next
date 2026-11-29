# Guilherme Pimenta: portfolio

## Stack

- [Next.js](https://nextjs.org) 16 com App Router, e [React](https://react.dev) 19
- TypeScript (modo `strict`)
- Tailwind CSS 4 e CSS Modules
- [motion](https://motion.dev) para as animações
- `next/font` com Roboto (texto) e Lora (títulos)

> A atualização ainda está em andamento. Veja o [plano de atualização](docs/plano-de-atualizacao.md).

## Idiomas

O site tem inglês e português, em rotas próprias: `/en` e `/pt`. Ao abrir `/`, o idioma é escolhido pelo cookie `lang` ou, na primeira visita, pelo idioma do navegador. A bandeira no topo troca de idioma.

Os textos ficam em `src/language/en/locale.json` e `src/language/pt/locale.json`. Para mudar um texto ou acrescentar uma experiência, edite os dois.

## Rodando localmente

Requer Node.js 20.9 ou mais novo.

```bash
npm install
npm run dev     # http://localhost:3000
```

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run start` | Serve o build de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | Checagem de tipos (`tsc --noEmit`) |

## Estrutura

```
src/
├── proxy.ts        # redireciona / para /en ou /pt
├── app/
│   ├── [lang]/     # layout e página de cada idioma
│   ├── _components/
│   └── global-not-found.tsx
├── components/     # seção de experiência
├── language/       # config, dicionários e JSON por idioma
└── shared/         # pre-loader, motion, magnetic
public/assets/      # vídeo do hero e prints dos projetos
```
