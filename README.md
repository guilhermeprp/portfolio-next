# Guilherme Pimenta: portfolio

[![CI](https://github.com/guilhermeprp/portfolio-next/actions/workflows/ci.yml/badge.svg)](https://github.com/guilhermeprp/portfolio-next/actions/workflows/ci.yml)

Site pessoal publicado em [guilhermeprp.vercel.app](https://guilhermeprp.vercel.app).

## Stack

- [Next.js](https://nextjs.org) 16.4 com App Router, e [React](https://react.dev) 19.3
- TypeScript 5.9 (modo `strict`)
- Tailwind CSS 4.3 e CSS Modules
- Animações em CSS (scroll-driven animations) e uma mola própria para o que segue o ponteiro
- `next/font` com Roboto (texto) e Lora (títulos)
- ESLint 9, Prettier 3 e Playwright para o teste smoke

> A Fase 6 (visual e transições) ainda está por vir. Veja o [plano de atualização](docs/plano-de-atualizacao.md).

## Idiomas

O site tem inglês e português, em rotas próprias: `/en` e `/pt`. Ao abrir `/`, o idioma é escolhido pelo cookie `lang` ou, na primeira visita, pelo idioma do navegador. A bandeira no topo troca de idioma.

Os textos ficam em `src/language/en/locale.json` e `src/language/pt/locale.json`. Para mudar um texto ou acrescentar uma experiência, edite os dois.

## Rodando localmente

Requer Node.js 22 ou mais novo (a versão do CI está em `.nvmrc`). O site precisa de servidor Node: a raiz `/` redireciona pelo idioma.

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
| `npm run typecheck` | Gera os tipos do Next e checa com `tsc --noEmit` |
| `npm run format` | Formata com o Prettier (tab, sem `;`) |
| `npm run format:check` | Confere a formatação sem alterar |
| `npm run test:e2e` | Teste smoke com Playwright sobre o build (rode `npm run build` antes; usa o Chrome instalado) |

Para o `git blame` pular o commit que formatou o código todo:

```bash
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

## Qualidade e CI

O GitHub Actions (`.github/workflows/ci.yml`) roda em todo pull request, a cada push na `master` e toda segunda-feira:

- `npm audit`, que falha com vulnerabilidade alta ou crítica;
- formatação, ESLint e checagem de tipos;
- build, teste smoke (as duas rotas carregam, a raiz redireciona pelo idioma, a bandeira troca de idioma, o pre-loader sai) e Lighthouse CI.

O Lighthouse CI (`lighthouserc.json`) mede `/en` e `/pt` no modo celular, 3 vezes cada, e falha se a mediana sair destes limites:

| Métrica | Limite |
|---|---|
| Performance | ≥ 85 |
| Acessibilidade e SEO | 100 |
| Boas práticas | ≥ 95 |
| LCP | ≤ 2,5 s |
| CLS | ≤ 0,1 |
| JavaScript | ≤ 160 KB |
| Vídeo | ≤ 500 KB |
| Total | ≤ 900 KB |

Os relatórios ficam como artefato do workflow. O Dependabot (`.github/dependabot.yml`) abre PRs semanais para o npm e mensais para as Actions, que são fixadas por SHA.

## Estrutura

```
src/
├── proxy.ts        # redireciona / para /en ou /pt
├── app/
│   ├── [lang]/     # layout, página e imagem de compartilhamento de cada idioma
│   ├── _components/
│   └── global-not-found.tsx
├── components/     # seção de experiência
├── config/         # domínio, GitHub e LinkedIn
├── language/       # config, dicionários e JSON por idioma
└── shared/         # pre-loader, hooks, mola e SEO
e2e/                # teste smoke (Playwright)
public/assets/      # vídeo do hero e prints dos projetos
.github/            # CI e Dependabot
```
