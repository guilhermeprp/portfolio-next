# Portfolio do Guilherme Pimenta

Site pessoal em Next.js (App Router) que funciona como currículo e vitrine para futuros clientes. É a primeira impressão do Guilherme para um cliente, então cada mudança é julgada por esta ordem de prioridade:

1. **Leve:** o cliente não espera o site carregar. É o critério que desempata qualquer decisão.
2. **Atrativo:** bonito, com animações fluidas e transições criativas.
3. **Seguro.**
4. **Bilíngue:** todo texto visível existe em PT e EN.
5. **Encontrável (SEO):** metadata, `hreflang`, sitemap e HTML semântico nos dois idiomas.

As metas medidas (Lighthouse, LCP, CLS, peso) ficam em `docs/plano-de-atualizacao.md`.

## Plano de atualização

O projeto passou por uma atualização em fases (Next 16, React 19, Tailwind 4, i18n por rotas, pre-loader, assets, segurança, SEO, infra e visual). Leia `docs/plano-de-atualizacao.md` antes de qualquer tarefa de atualização, refatoração, animação, performance, idioma, pre-loader ou SEO. Ele tem o diagnóstico, as decisões aprovadas, os subagentes de cada fase e o checklist com a fase atual.

## Mapa da página

As rotas `/en` e `/pt` (`src/app/[lang]/page.tsx`, HTML estático) montam, nesta ordem, dentro de `<div class="pl-stage">` (é ela que faz o zoom de entrada do pre-loader):
- **Pre-loader** (`src/shared/components/pre-loader/`): está no HTML inicial e é feito com CSS e um script inline. A barra avança por marcos reais de carregamento, entre 1 s e 3 s, fica vermelha a partir de 70% e, no disparo, solta um anel com estilhaços e abre a tela ao meio. Aparece só na primeira visita da sessão (`sessionStorage`). Ao sair, dispara o evento `pl:done`. O script inline também marca `html[data-hero]` em toda visita (`go` sem pre-loader, `pl` com ele), que libera a animação do título do hero. A CSP (`next.config.js`) libera scripts inline com `'unsafe-inline'`: não acrescente hash nem nonce ao `script-src`, ou o navegador ignora o `'unsafe-inline'` e quebra o pre-loader e a hidratação.
- **Barra de leitura** (`src/app/_components/reading-bar.tsx`, CSS `.reading-bar` em `globals.css`): 2 px no topo, nas cores da barra do pre-loader, que cresce com a rolagem (`animation-timeline: scroll(root)`). Some sem suporte ou com reduced-motion.
- **Navegação** (`src/app/_components/navigation.tsx`, no `<header>`): menu fixo (z-20, acima do hero) com links para `#home`, `#about`, `#projects` e `#experience`, efeito magnético (`src/shared/components/magnetic.tsx`) e um ponto branco sob o link em hover e foco. Transparente no topo, ganha fundo preto nos primeiros 80 px de rolagem (CSS em `navigation.module.css`, com degradê de reserva sem `scroll()`). No topo à direita, a bandeira do idioma atual abre um menu com os idiomas (`language-switch.tsx`).
- **Banner** (`src/app/_components/banner/`): hero de `100svh` com tagline *"The Wizard of Development, casting wonderful layouts"* (PT: *"O Mago do Desenvolvimento, conjurando layouts incríveis"*). O título (`hero-title.tsx`, `split-title.ts`) entra com o feitiço "Traço da varinha": uma faísca off-white percorre as palavras e acende as letras. É só CSS e só roda com `html[data-hero]`; com pre-loader, espera a tela abrir. Sem JS ou com reduced-motion, o título já vem pronto, e o leitor de tela lê o título uma vez. O indicador de rolagem (contorno de mouse com mouse, trilho no toque) leva a `#about`. O fundo abre com o primeiro quadro do vídeo (poster AVIF/WebP), e o vídeo (`hero-video.tsx`) assume no mesmo quadro, sem emenda visível. Há uma versão vertical para celular (< 768 px) e uma 720p para tablet e PC, em AV1 com MP4 de reserva. O vídeo só baixa depois do `load` e da saída do pre-loader. Com reduced-motion, economia de dados ou rede 2g/3g, fica o poster parado. Ao rolar para fora do hero, o conteúdo se afasta inclinando para trás, como a capa de um livro fechando, e o fundo dá um zoom (`view-timeline: --hero`, só na saída). Só o bloco do título se move: as letras e o feitiço continuam intactos.
- **Sobre** (`src/app/_components/about.tsx`): uma frase de apresentação com capitular em Lora e 4 pilares em cards.
- **Divisor** (`src/app/_components/divider.tsx`): entre Sobre e Projetos e entre Projetos e Experiência, uma estrela branca entre duas linhas, que gira acompanhando a rolagem.
- **Projetos** (`src/app/_components/projects/`): com mouse, cada linha é um link para o site do projeto, com o tipo e as tecnologias (`kind`); cada linha entra crescendo ao rolar, e no hover ela se inverte por `backdrop-filter` (por isso a linha tem fundo próprio); modal e cursor ("Visitar ↗" ou "Código ↗") seguem o ponteiro; as imagens (AVIF/WebP) só baixam no primeiro movimento do mouse sobre a seção. No toque, pilha de cards (`project-stack.tsx`): o card 01 já vem aberto e os demais abrem um por um conforme o scroll, quando o cabeçalho aparece no pé da tela, e fecham ao subir. Fechado é escuro, aberto é branco, com descrição, print e botão "Visitar site" para o projeto. O print de cada card só baixa quando ele começa a abrir. Sem JS ou com reduced-motion, todos ficam abertos.
- **Experiência** (`src/app/_components/experience/`): linha do tempo lida dos `locale.json`, que acende conforme a rolagem (`view-timeline`). Só a Ailos é emprego atual, e a bolinha dela tem um anel tracejado.
- **Rodapé** (`src/app/_components/footer.tsx`): brasão da torre do mago (`src/shared/components/crest.tsx`, versão `compact`; a 404 usa a `full`), links para GitHub e LinkedIn e ©. Fora do `<main>`, junto com os metadados de SEO (`src/shared/seo/`: metadata, hreflang, JSON-LD), o `sitemap.ts`, o `robots.ts` e a imagem de compartilhamento (`[lang]/opengraph-image.tsx`, gerada no build).

## Idiomas

- Rotas `/en` e `/pt` em `src/app/[lang]/`, geradas como HTML estático. Um idioma inválido cai na 404 (`src/app/global-not-found.tsx`). Um script inline escolhe um idioma só: o do prefixo da URL, depois o cookie `lang`, depois o idioma do navegador, e por último inglês. Sem JS, mostra os dois.
- A raiz `/` só redireciona (`src/proxy.ts`, que roda apenas em `/`): vale o cookie `lang`; sem ele, o `Accept-Language`. Por isso o site precisa de servidor Node ou Vercel.
- A bandeira (`src/app/_components/language-switch.tsx`) é um `<a href>` que grava o cookie no clique. A troca tem view transition entre documentos (`@view-transition` em `globals.css`, só sem reduced-motion): a página sobe e a bandeira gira como moeda.
- Os textos ficam em `src/language/{en,pt}/locale.json` e são lidos só no servidor (`dictionaries.ts` com `server-only`). Client Components recebem o texto por props.
- Todo texto novo entra nos dois `locale.json` ao mesmo tempo, com as mesmas chaves.
- `src/config/site.ts` é a fonte única do domínio (`https://guilhermeprp.vercel.app`), do GitHub e do LinkedIn. Em deploy de preview da Vercel (`VERCEL_ENV=preview`), o site sai com `noindex` e o `robots.txt` bloqueia tudo.

## Convenções

- Alias `@/*` aponta para `src/*`.
- Código legível e manutenível, seguindo clean code, clean architecture e SOLID: nomes que dizem o que a coisa faz, componentes e funções pequenos com uma responsabilidade, sem duplicação. Comentários só em funções complexas, explicando o porquê.
- Arquitetura coerente com o projeto: dados e textos (`locale.json`, listas como `PROJECTS`) e configuração (`src/language/config.ts`, `next.config.js`) ficam separados da apresentação. Server Components por padrão; Client Component só onde há interação ou API do navegador, recebendo o texto por props.
- Design patterns só quando resolvem um problema real deste projeto (composição de componentes, componentes de efeito reaproveitáveis como o `Magnetic`, hooks para lógica de navegador, tabelas de configuração no lugar de condicionais espalhadas). Evite abstrações que o site não precisa: elas pesam no bundle.
- Todo componente é responsivo e mobile friendly: funciona de 360 px até o desktop sem rolagem horizontal e com áreas de toque de pelo menos 44 px. Se o componente depende de hover, ele tem uma versão sem hover para toque. Antes de dar por terminado, confira em 412 px e em 1440 px.
- Estilo: CSS Modules por componente e Tailwind para utilidades. As variáveis de cor ficam em `src/app/globals.css`, junto com as classes globais de rolagem: `.turn-page` (títulos e frase do Sobre), `.turn-card` (cards do Sobre e da Experiência), `.turn-plate` (linhas de projetos no desktop) e `.reveal` (só no rodapé). Também ficam lá `.footer-link` e `.press`.
- Fontes (`src/shared/fonts.ts`, variáveis no `<html>`): Roboto no texto; Cinzel (`--font-display`, subset local em `src/shared/fonts/`) nos títulos de seção; Roboto 900 (`--font-title`) nos nomes de projetos, empresas e pilares; Lora só no título do hero e na capitular. O nome no brasão usa Pirata One convertida em paths, sem arquivo de fonte.
- Identidade "Códex Anotado": o site como um grimório. Títulos de seção como capítulos (`SectionTitle` com `chapter` do `locale.json`: "Cap. I · Sobre", fora do nome acessível), capitular, divisor com estrela e brasão da torre do mago. Sem cantoneiras nos cards. Ornamentos só em branco; o vermelho fica para o que já era destaque (hero, linha do tempo, etiquetas). Sem dourado e sem sintaxe de comentário de código (`/* */`, `//`) no visual. Brilhos em off-white `hsl(220 30% 96%)`.
- Animações: sem biblioteca. Entradas e efeitos ligados ao scroll em CSS (`animation-timeline: scroll()`/`view()` dentro de `@supports`, com o estado padrão sempre visível). As classes `.turn-*` têm três fases: entrada, parallax (`--px`, padrão 40px) e saída (a partir de `--exit-start`). Cada módulo ajusta essas variáveis. Elementos que seguem o ponteiro usam a mola de `src/shared/lib/spring.ts`, escrevendo direto no estilo por ref, sem re-render por quadro. Leia o scroll em JS só quando o CSS não resolver, com listener passivo e `requestAnimationFrame`.
- Animações animam só `transform` e `opacity` e respeitam `prefers-reduced-motion`. Exceções aprovadas: na pilha de projetos do toque, o scroll anima `clip-path` e `transform` do card (o layout já reserva a altura de aberto, então não há CLS) e as cores de fundo e texto do card (`color-mix` com `--p`); no título do hero, a entrada (cerca de 1,3 s, uma vez) anima `filter` e `text-shadow`.
- Media queries no React usam `useMediaQuery` (`src/shared/hooks/`), que é seguro na hidratação.
- Arquivos em `public/assets/` têm cache de 1 ano: ao mudar o conteúdo, mude o nome (`-v2`).
- Antes de dar uma tarefa por terminada, rode `npm run format`, `npm run lint`, `npm run typecheck`, `npm run build` e `npm run test:e2e` e confira que passaram. São os mesmos passos do CI (`.github/workflows/ci.yml`), que também roda o Lighthouse com as metas.
- Documentação e conversa em português.
