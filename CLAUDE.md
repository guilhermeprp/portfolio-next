# Portfolio do Guilherme Pimenta

Site pessoal em Next.js (App Router) que funciona como currículo e vitrine para futuros clientes. É a primeira impressão do Guilherme para um cliente, então cada mudança é julgada por esta ordem de prioridade:

1. **Leve:** o cliente não espera o site carregar. É o critério que desempata qualquer decisão.
2. **Atrativo:** bonito, com animações fluidas e transições criativas.
3. **Seguro.**
4. **Bilíngue:** todo texto visível existe em PT e EN.
5. **Encontrável (SEO):** metadata, `hreflang`, sitemap e HTML semântico nos dois idiomas.

As metas medidas (Lighthouse, LCP, CLS, peso) ficam em `docs/plano-de-atualizacao.md`.

## Plano de atualização

O projeto está em migração (Tailwind 3 → 4, i18n por rotas, assets, segurança, SEO; Next 16, React 19, `motion` e o pre-loader novo já entraram). Leia `docs/plano-de-atualizacao.md` antes de qualquer tarefa de atualização, refatoração, animação, performance, idioma, pre-loader ou SEO. Ele tem o diagnóstico, as decisões aprovadas, os subagentes de cada fase e o checklist com a fase atual.

## Mapa da página

As rotas `/en` e `/pt` (`src/app/[lang]/page.tsx`, HTML estático) montam, nesta ordem:
- **Pre-loader** (`src/shared/components/pre-loader/`): está no HTML inicial e é feito com CSS e um script inline. A barra avança por marcos reais de carregamento, entre 1 s e 3 s, fica vermelha a partir de 70% e, no disparo, solta um anel com estilhaços e abre a tela ao meio. Aparece só na primeira visita da sessão (`sessionStorage`). O hash da CSP sai da constante em `pre-loader-script.mjs`.
- **Navegação** (`src/app/_components/navigation.tsx`): menu fixo com efeito magnético (`src/shared/components/magnetic.tsx`). A bandeira de idioma fica no topo à direita.
- **Banner** (`src/app/_components/banner/`): hero com vídeo de fundo e tagline *"The Magician of Development, casting wonderful layouts"* (PT: *"O Mago do Desenvolvimento, conjurando layouts incríveis"*).
- **Projetos** (`src/app/_components/projects/`): lista com modal e cursor que seguem o ponteiro.
- **Experiência** (`src/components/home/experience/`): linha do tempo lida dos `locale.json`. Só a Ailos é emprego atual.

## Idiomas

- Rotas `/en` e `/pt` em `src/app/[lang]/`, geradas como HTML estático. Um idioma inválido cai na 404 bilíngue (`src/app/global-not-found.tsx`).
- A raiz `/` só redireciona (`src/proxy.ts`, que roda apenas em `/`): vale o cookie `lang`; sem ele, o `Accept-Language`. Por isso o site precisa de servidor Node ou Vercel.
- A bandeira (`src/app/_components/language-switch.tsx`) é um `<a href>` que grava o cookie no clique.
- Os textos ficam em `src/language/{en,pt}/locale.json` e são lidos só no servidor (`dictionaries.ts` com `server-only`). Client Components recebem o texto por props.
- Todo texto novo entra nos dois `locale.json` ao mesmo tempo, com as mesmas chaves.
- `NEXT_PUBLIC_SITE_URL` define o domínio usado no canonical e no `hreflang`.

## Convenções

- Alias `@/*` aponta para `src/*`.
- Estilo: CSS Modules por componente e Tailwind para utilidades. As variáveis de cor ficam em `src/app/globals.css`.
- Animações: `motion` (`motion/react`) é a biblioteca do projeto, com `LazyMotion` + `m.*`. Elementos que seguem o ponteiro usam `useMotionValue` + `useSpring`.
- Animações animam só `transform` e `opacity` e respeitam `prefers-reduced-motion`.
- Antes de dar uma tarefa por terminada, rode `npm run build` e confira que passou.
- Documentação e conversa em português.
