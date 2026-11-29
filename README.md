# Guilherme Pimenta: portfolio

## Stack

- [Next.js](https://nextjs.org) 13 com App Router, e [React](https://react.dev) 18
- TypeScript (modo `strict`)
- Tailwind CSS e CSS Modules
- [framer-motion](https://www.framer.com/motion/) e [GSAP](https://gsap.com) para as animações
- `next/font` com Roboto (texto) e Lora (títulos)

> As versões estão sendo atualizadas para Next 16, React 19 e Tailwind 4. Veja o [plano de atualização](docs/plano-de-atualizacao.md).

## Idiomas

O site tem inglês (padrão) e português. A tradução é feita por um Context próprio, sem biblioteca, em [src/language/locale.tsx](src/language/locale.tsx):

- os textos ficam em `src/language/en-us/locale.json` e `src/language/pt-br/locale.json`, tipados por `locale.type.ts`;
- o idioma escolhido fica salvo no `localStorage` (`src/data/storage-manage.ts`).

Para mudar um texto ou acrescentar uma experiência, edite os dois `locale.json`.

> Hoje só a seção de experiência é traduzida; banner, menu, projetos e pre-loader ainda estão fixos em inglês. A tradução do site inteiro faz parte da Fase 4 do plano.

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
| `npm run lint` | ESLint (`next/core-web-vitals`) |

## Estrutura

```
src/
├── app/            # App Router: layout, página, loading, 404 e seções da home
│   └── _components/
├── components/     # seção de experiência
├── language/       # i18n própria (Context + JSON por idioma)
├── data/           # wrappers de localStorage/sessionStorage
└── shared/         # componentes reutilizáveis (magnetic, page-fade)
public/assets/      # vídeo do hero e prints dos projetos
```
