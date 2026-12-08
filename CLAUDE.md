# Portfolio do Guilherme Pimenta

Site pessoal em Next.js (App Router) que funciona como currículo e vitrine para futuros clientes. É a primeira impressão do Guilherme para um cliente, então cada mudança é julgada por esta ordem de prioridade:

1. **Leve:** o cliente não espera o site carregar. É o critério que desempata qualquer decisão.
2. **Atrativo:** bonito, com animações fluidas e transições criativas.
3. **Seguro.**
4. **Bilíngue:** todo texto visível existe em PT e EN.
5. **Encontrável (SEO):** metadata, `hreflang`, sitemap e HTML semântico nos dois idiomas.

As metas medidas (Lighthouse, LCP, CLS, peso) ficam em `.claude/plano-de-atualizacao.md`.

## Plano de atualização

O projeto passou por uma atualização em fases (Next 16, React 19, Tailwind 4, i18n por rotas, pre-loader, assets, segurança, SEO, infra e visual). Leia `.claude/plano-de-atualizacao.md` antes de qualquer tarefa de atualização, refatoração, animação, performance, idioma, pre-loader ou SEO. Ele tem o diagnóstico, as decisões aprovadas, os subagentes de cada fase e o checklist com a fase atual.

## Mapa da página

O que cada parte da página faz (pre-loader, barra de leitura, navegação, cursor, hero com névoa e grimório, Sobre, divisor, Projetos, Experiência e rodapé), com os arquivos e o comportamento, fica em `.claude/contexto-da-aplicacao.md`. Leia esse arquivo antes de mexer em qualquer parte da página e atualize-o quando o comportamento mudar.

A CSP (`next.config.js`) libera scripts inline com `'unsafe-inline'`: não acrescente hash nem nonce ao `script-src`, ou o navegador ignora o `'unsafe-inline'` e quebra o pre-loader e a hidratação.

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
- Estilo: CSS Modules por componente e Tailwind para utilidades. As variáveis de cor ficam em `src/app/globals.css`, junto com as classes globais de rolagem: `.turn-page` (títulos e frase do Sobre), `.turn-card` (cards do Sobre e da Experiência), `.turn-plate` (linhas de projetos no desktop) e `.reveal` (só no rodapé). Também ficam lá `.footer-link` e `.press`. Cores de destaque: `--red` (#ff003c) e `--ember` (#ff6b4a), este só no fim do degradê da barra de leitura e do pre-loader.
- Fontes (`src/shared/fonts.ts`, variáveis no `<html>`): Roboto no texto; Cinzel (`--font-display`, subset local em `src/shared/fonts/`) nos títulos de seção; Roboto 900 (`--font-title`) nos nomes de projetos, empresas e pilares; Lora só no título do hero e na capitular. O nome no brasão usa Pirata One convertida em paths, sem arquivo de fonte.
- Identidade "Códex Anotado": o site como um grimório. Títulos de seção como capítulos (`SectionTitle` com `chapter` do `locale.json`: "Cap. I · Sobre", fora do nome acessível), capitular, divisor com estrela e brasão da torre do mago. Sem cantoneiras nos cards. Ornamentos só em branco; o vermelho fica para o que já era destaque (hero, linha do tempo, etiquetas). Sem dourado e sem sintaxe de comentário de código (`/* */`, `//`) no visual. Brilhos em off-white `hsl(220 30% 96%)`.
- Animações: sem biblioteca. Entradas e efeitos ligados ao scroll em CSS (`animation-timeline: scroll()`/`view()` dentro de `@supports`, com o estado padrão sempre visível). As classes `.turn-*` têm três fases: entrada, parallax (`--px`, padrão 40px) e saída (a partir de `--exit-start`). Cada módulo ajusta essas variáveis. Elementos que seguem o ponteiro usam a mola de `src/shared/lib/spring.ts` (exceto o cursor de ponto, que segue sem atraso), escrevendo direto no estilo por ref, sem re-render por quadro. Leia o scroll em JS só quando o CSS não resolver, com listener passivo e `requestAnimationFrame`.
- Animações animam só `transform` e `opacity` e respeitam `prefers-reduced-motion`. Exceções aprovadas: a névoa do hero roda um laço contínuo em WebGL num worker, pausado fora da tela e com a aba oculta; na pilha de projetos do toque, o scroll anima `clip-path` e `transform` do card (o layout já reserva a altura de aberto, então não há CLS) e as cores de fundo e texto do card (`color-mix` com `--p`); no título do hero, a entrada (cerca de 2,5 a 3 s, uma vez) anima `filter` e `text-shadow` das letras por Web Animations, e a faísca é desenhada num canvas com `requestAnimationFrame` só durante o gesto (o canvas é removido no fim); o grimório desenha em WebGL num worker só enquanto algo se move (despertar, feitiço, inclinação pelo ponteiro), pausado fora da tela, com a aba oculta e em repouso; a névoa e o grimório mandam um quadro por vez ao worker; a máscara radial das bordas do grimório anima o raio (`@property`) por 0,4 a 0,8 s ao despertar e ao adormecer.
- Media queries no React usam `useMediaQuery` (`src/shared/hooks/`), que é seguro na hidratação.
- Arquivos em `public/assets/` têm cache de 1 ano: ao mudar o conteúdo, mude o nome (`-v2`).
- Antes de dar uma tarefa por terminada, rode `npm run format`, `npm run lint`, `npm run typecheck`, `npm run build` e `npm run test:e2e` e confira que passaram. São os mesmos passos do CI (`.github/workflows/ci.yml`), que também roda o Lighthouse com as metas.
- Documentação e conversa em português.
