# Portfolio do Guilherme Pimenta

Site pessoal em Next.js (App Router) que funciona como currículo e vitrine para futuros clientes. É a primeira impressão do Guilherme para um cliente, então cada mudança é julgada por esta ordem de prioridade:

1. **Leve:** o cliente não espera o site carregar. É o critério que desempata qualquer decisão.
2. **Atrativo:** bonito, com animações fluidas e transições criativas.
3. **Seguro.**
4. **Bilíngue:** todo texto visível existe em PT e EN.
5. **Encontrável (SEO):** metadata, `hreflang`, sitemap e HTML semântico nos dois idiomas.

As metas medidas (Lighthouse, LCP, CLS, peso) ficam em `docs/plano-de-atualizacao.md`.

## Plano de atualização

O projeto está em migração (Tailwind 3 → 4, i18n por rotas, assets, segurança, SEO; Next 16, React 19 e o pre-loader novo já entraram). Leia `docs/plano-de-atualizacao.md` antes de qualquer tarefa de atualização, refatoração, animação, performance, idioma, pre-loader ou SEO. Ele tem o diagnóstico, as decisões aprovadas, os subagentes de cada fase e o checklist com a fase atual.

## Mapa da página

As rotas `/en` e `/pt` (`src/app/[lang]/page.tsx`, HTML estático) montam, nesta ordem, dentro de `<div class="pl-stage">` (é ela que faz o zoom de entrada do pre-loader):
- **Pre-loader** (`src/shared/components/pre-loader/`): está no HTML inicial e é feito com CSS e um script inline. A barra avança por marcos reais de carregamento, entre 1 s e 3 s, fica vermelha a partir de 70% e, no disparo, solta um anel com estilhaços e abre a tela ao meio. Aparece só na primeira visita da sessão (`sessionStorage`). Ao sair, dispara o evento `pl:done`. A CSP (`next.config.js`) libera scripts inline com `'unsafe-inline'`: não acrescente hash nem nonce ao `script-src`, ou o navegador ignora o `'unsafe-inline'` e quebra o pre-loader e a hidratação.
- **Navegação** (`src/app/_components/navigation.tsx`, no `<header>`): menu fixo com links para `#home` e `#experience` e efeito magnético (`src/shared/components/magnetic.tsx`). Transparente no topo, ganha fundo preto nos primeiros 80 px de rolagem (CSS em `navigation.module.css`). No topo à direita, a bandeira do idioma atual abre um menu com os idiomas (`language-switch.tsx`).
- **Banner** (`src/app/_components/banner/`): hero com tagline *"The Wizard of Development, casting wonderful layouts"* (PT: *"O Mago do Desenvolvimento, conjurando layouts incríveis"*). O fundo abre com o primeiro quadro do vídeo (poster AVIF/WebP), e o vídeo (`hero-video.tsx`) assume no mesmo quadro, sem emenda visível. Há uma versão vertical para celular (< 768 px) e uma 720p para tablet e PC, em AV1 com MP4 de reserva. O vídeo só baixa depois do `load` e da saída do pre-loader. Com reduced-motion, economia de dados ou rede 2g/3g, fica o poster parado.
- **Projetos** (`src/app/_components/projects/`): com mouse, modal e cursor que seguem o ponteiro; as imagens (AVIF/WebP) só baixam no primeiro movimento do mouse sobre a seção. No toque, pilha de cards (`project-stack.tsx`): o card 01 já vem aberto e os demais abrem um por um conforme o scroll, quando o cabeçalho aparece no pé da tela, e fecham ao subir. Fechado é escuro, aberto é branco, com descrição, print e botão "Explorar mais" para o projeto. O print de cada card só baixa quando ele começa a abrir. Sem JS ou com reduced-motion, todos ficam abertos.
- **Experiência** (`src/components/home/experience/`): linha do tempo lida dos `locale.json`. Só a Ailos é emprego atual.
- **Rodapé** (`src/app/_components/footer.tsx`): links para GitHub e LinkedIn e ©. Fora do `<main>`, junto com os metadados de SEO (`src/shared/seo/`: metadata, hreflang, JSON-LD), o `sitemap.ts`, o `robots.ts` e a imagem de compartilhamento (`[lang]/opengraph-image.tsx`, gerada no build).

## Idiomas

- Rotas `/en` e `/pt` em `src/app/[lang]/`, geradas como HTML estático. Um idioma inválido cai na 404 bilíngue (`src/app/global-not-found.tsx`).
- A raiz `/` só redireciona (`src/proxy.ts`, que roda apenas em `/`): vale o cookie `lang`; sem ele, o `Accept-Language`. Por isso o site precisa de servidor Node ou Vercel.
- A bandeira (`src/app/_components/language-switch.tsx`) é um `<a href>` que grava o cookie no clique.
- Os textos ficam em `src/language/{en,pt}/locale.json` e são lidos só no servidor (`dictionaries.ts` com `server-only`). Client Components recebem o texto por props.
- Todo texto novo entra nos dois `locale.json` ao mesmo tempo, com as mesmas chaves.
- `src/config/site.ts` é a fonte única do domínio (`https://guilhermeprp.vercel.app`), do GitHub e do LinkedIn. Em deploy de preview da Vercel (`VERCEL_ENV=preview`), o site sai com `noindex` e o `robots.txt` bloqueia tudo.

## Convenções

- Alias `@/*` aponta para `src/*`.
- Código legível e manutenível, seguindo clean code, clean architecture e SOLID: nomes que dizem o que a coisa faz, componentes e funções pequenos com uma responsabilidade, sem duplicação. Comentários só em funções complexas, explicando o porquê.
- Arquitetura coerente com o projeto: dados e textos (`locale.json`, listas como `PROJECTS`) e configuração (`src/language/config.ts`, `next.config.js`) ficam separados da apresentação. Server Components por padrão; Client Component só onde há interação ou API do navegador, recebendo o texto por props.
- Design patterns só quando resolvem um problema real deste projeto (composição de componentes, componentes de efeito reaproveitáveis como o `Magnetic`, hooks para lógica de navegador, tabelas de configuração no lugar de condicionais espalhadas). Evite abstrações que o site não precisa: elas pesam no bundle.
- Todo componente é responsivo e mobile friendly: funciona de 360 px até o desktop sem rolagem horizontal e com áreas de toque de pelo menos 44 px. Se o componente depende de hover, ele tem uma versão sem hover para toque. Antes de dar por terminado, confira em 412 px e em 1440 px.
- Estilo: CSS Modules por componente e Tailwind para utilidades. As variáveis de cor ficam em `src/app/globals.css`.
- Animações: sem biblioteca. Entradas e efeitos ligados ao scroll em CSS (`animation-timeline: scroll()`/`view()` dentro de `@supports`, com o estado padrão sempre visível). Elementos que seguem o ponteiro usam a mola de `src/shared/lib/spring.ts`, escrevendo direto no estilo por ref, sem re-render por quadro. Leia o scroll em JS só quando o CSS não resolver, com listener passivo e `requestAnimationFrame`.
- Animações animam só `transform` e `opacity` e respeitam `prefers-reduced-motion`. Exceção aprovada: na pilha de projetos do toque, o scroll anima a altura do corpo (`grid-template-rows` 0fr→1fr) e as cores de fundo e texto do card (`color-mix` com `--p`).
- Media queries no React usam `useMediaQuery` (`src/shared/hooks/`), que é seguro na hidratação.
- Arquivos em `public/assets/` têm cache de 1 ano: ao mudar o conteúdo, mude o nome (`-v2`).
- Antes de dar uma tarefa por terminada, rode `npm run format`, `npm run lint`, `npm run typecheck`, `npm run build` e `npm run test:e2e` e confira que passaram. São os mesmos passos do CI (`.github/workflows/ci.yml`), que também roda o Lighthouse com as metas.
- Documentação e conversa em português.
