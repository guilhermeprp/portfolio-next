# Plano de atualização do portfolio

Diagnóstico feito em 28/11/2026. O último commit do projeto é de 25/08/2024.

## Objetivo

O site é o currículo do Guilherme e será apresentado a futuros clientes. Toda decisão deste plano segue esta ordem de prioridade:

1. **Leve:** o cliente não pode esperar o site carregar.
2. **Atrativo:** bonito, com animações fluidas e transições criativas.
3. **Seguro.**
4. **Bilíngue:** todo o site em português e inglês, com troca pelo visitante.
5. **Encontrável (SEO):** quem buscar pelo Guilherme no Google encontra o site, nos dois idiomas, com título, descrição e prévia de link bem apresentados.

### Metas
Medidas com Lighthouse em modo mobile, sobre o build de produção. A Fase 0 registra os valores atuais, para comparar.

| Métrica | Meta |
|---|---|
| Lighthouse Performance (mobile) | ≥ 90, buscando 95 |
| LCP (maior elemento visível) | ≤ 2,5 s |
| CLS (deslocamento de layout) | ≤ 0,1 |
| INP (resposta a interação) | ≤ 200 ms |
| JavaScript inicial (gzip) | ≤ 150 KB |
| Peso da primeira carga no celular, até o site abrir | ≤ 400 KB |
| Névoa do hero | Motor lazy ≤ 7 KB gzip, mesmas condições de disparo (nada com economia de dados, rede lenta ou reduced-motion), pausa fora da tela |
| `npm audit` | Zero vulnerabilidades altas ou críticas |
| Idiomas | 100% dos textos visíveis, metadata e 404 em PT e EN |
| Lighthouse SEO | 100 nas duas rotas |
| Dados estruturados (JSON-LD) | Validados sem erros no Rich Results Test do Google |

Animações só podem usar `transform` e `opacity`, e devem respeitar `prefers-reduced-motion`.

## Diagnóstico

### Estado atual
- Next 13.4.12, React 18.2, TypeScript 5.1, Tailwind 3.3, framer-motion 10, gsap 3.12. Node local: 22.20.
- **O build está quebrado:** `next build` falha com erro de tipo em `src/app/_components/projects/projects.tsx` (L52-74). Os `useRef(null)` não têm tipo e recebem `gsap.quickTo`. A correção é `useRef<gsap.QuickToFunc | null>(null)`.
- **`npm audit`:** 19 vulnerabilidades (1 crítica, 12 altas, 6 moderadas). A crítica é do `next` e só some numa versão 15.5 ou mais nova.
- **Estrutura:** página única (`/`) no App Router, sem data fetching nem API routes. O `next/image` já usa as props atuais.

### Dependências
| Pacote | Atual | Mais recente | O que fazer |
|---|---|---|---|
| next / eslint-config-next | 13.4.12 | 16.4.6 | Atualizar (mudança grande) |
| react / react-dom (+ @types) | 18.2 | 19.3 | Atualizar junto com o Next |
| tailwindcss | 3.3.3 | 4.3.5 | Atualizado para 4.3.5 com `@tailwindcss/postcss` (Fase 2) |
| framer-motion | 10.15 | 14.14 | Substituído por `motion` 14.14.0 (Fase 3) |
| gsap | 3.12.2 | 3.15.1 | Removido (Fase 3) |
| eslint | 8.46 | 10.16 | Atualizado para 9.39.5 com flat config: os plugins do eslint-config-next ainda pedem ^9 |
| typescript | 5.1.6 | 7.0.2 | Ir para o 5.x mais recente; avaliar o 7 depois |
| @studio-freight/lenis, i18next, react-i18next | — | — | Remover: não são usados |
| @fortawesome/* | — | — | Remover: só aparecem num arquivo morto |
| @types/*, eslint, typescript, autoprefixer | — | — | Mover para `devDependencies` |

### Problemas no código
- **Código morto:** `src/components/home/navigation.tsx`, `src/components/home/projects/` (todo comentado), `src/shared/components/lazy-image.tsx`, `src/shared/utils/client-checker.ts`, atributos `data-aos` sem a biblioteca, e as chaves `projects`/`skills` do `locale.json` que não são mostradas.
- **Bugs:**
  - `magnetic.tsx` L29-31 remove listeners com funções anônimas novas, então eles nunca são removidos.
  - `new Promise(async ...)` em `locale.tsx` e `lazy-image.tsx`.
  - O favicon aponta para `/assets/favicon.ico`, que não existe.
  - `<html lang="en">` fixo.
  - `rgba(var(--red))` com uma variável `hsl`.
- **Performance:**
  - O vídeo do hero tem 25 MB e toca sozinho logo na abertura.
  - O pre-loader segura o conteúdo por 2 s fixos, mesmo quando a página já carregou. A intenção original era acompanhar o carregamento real (ver Fase 4.2).
  - O `LocaleProvider` começa com textos vazios e só preenche depois de ler o `localStorage`. Isso faz o conteúdo piscar e mexe no layout (CLS). Também não detecta o idioma do navegador.
- **Idiomas:** só a seção de experiência é traduzida. Banner, menu, projetos, pre-loader, 404 e metadata estão fixos em inglês.
- **SEO:**
  - Metadata genérico (`"Guilherme Pimenta's personal website"`), só em inglês, sem OpenGraph, sem `canonical` e sem `hreflang`.
  - Não há `sitemap.xml`, `robots.txt` nem dados estruturados.
  - Hierarquia de títulos quebrada: dois `<h1>` (banner e experiência), um `<h6>` antes do `<h1>` no banner e `<h3>` antes de `<h2>` na experiência.
  - As imagens dos projetos usam `alt="image"` (`projects.tsx` L112).
  - Os textos só aparecem depois do JavaScript, porque o `LocaleProvider` começa vazio. Isso atrapalha a indexação.
- **Conteúdo:** as experiências estavam desatualizadas (EEmovel como "Current", sem o cargo atual na Ailos). **Resolvido na Fase 0** a partir do PDF do LinkedIn (28/11/2026): datas corrigidas, descrições novas nos dois idiomas e a Ailos dividida em dois cargos (Sr Front End Analyst 11/2021–09/2025 e Sr Fullstack Analyst desde 07/2025).
- **Acessibilidade:** `<a onClick>` sem `href` no menu; o botão "More work" não faz nada.
- **Assets (57 MB em `public/`):** vídeo do hero de 25 MB, outro vídeo de 23 MB sem uso, PNGs de 1 a 2 MB.
- **Segurança:** além do `npm audit`, não há headers de segurança configurados.
- **Infra:** sem testes, sem CI, sem Prettier.

## Como executar

- Tudo na branch `chore/upgrade-2026`, com um commit por fase e o build rodando no fim de cada uma.
- **Em sequência:** as Fases 1, 2 e 3 mexem no `package.json`/lockfile e não podem rodar em paralelo. Na Fase 4, a 4.1 move arquivos de lugar e a 4.2 define o script do pre-loader que a CSP da 4.3 precisa liberar, então as três rodam nessa ordem. A 4.4 (SEO) vem por último, porque mexe no metadata e nos componentes que as etapas anteriores alteram.
- **Em paralelo:** só onde os arquivos não se cruzam, com `isolation: "worktree"` quando houver edição.
- **Revisão:** ao fim de cada fase, um revisor de modelo diferente de quem implementou olha o diff.
- **Medição:** a partir da Fase 1, toda fase termina com um Lighthouse comparado às metas. Uma fase que piora as métricas não é commitada.
  - Exceção: na Fase 1 a Performance caiu de 66 para 62 pelo runtime do React 19 e do Next 16. Ela foi commitada junto com as Fases 3 e 4.2, que recuperaram a nota.
- **Modelos:** haiku para busca, sonnet para implementação, opus para planejamento, bug difícil e revisão crítica.
- **Subagentes que não serão usados:** o `implementador` é específico de C#/.NET, então entra o `general-purpose` no lugar. O `revisor` e o `revisor-profundo` recebem no prompt que o projeto é um portfolio Next.js pessoal, para não aplicar regras Ailos.
- **Sem subagente:** edições pontuais, `npm audit`, `next build`, commits e o README.

## Fases

### Fase 0: base limpa e medição inicial (ainda no Next 13)
1. Corrigir o erro de tipo para o build voltar a passar.
2. Medir o Lighthouse mobile do build atual e registrar neste arquivo.
3. Apagar o código morto, os assets sem uso e as dependências não usadas.
4. Reorganizar as `devDependencies` e adicionar `"engines": { "node": ">=20.9" }`.

| Subagente | Modelo | Tarefa |
|---|---|---|
| direto | — | Corrigir o tipo do `useRef` |
| `general-purpose` | sonnet | Rodar `next start` e o Lighthouse mobile, e devolver as métricas |
| `Explore` | haiku | Confirmar que nada marcado como morto é referenciado |
| `general-purpose` | sonnet | Remover, reorganizar dependências, build verde |
| `revisor` | sonnet | Revisar que nada usado foi removido |

### Fase 1: Next 16 + React 19
1. `npx @next/codemod@latest upgrade latest`, indo direto da 13 para a 16.
2. Atualizar `react`, `react-dom` e `@types/react*` para a 19.
3. Trocar `next lint` por `eslint .` com `eslint.config.mjs` e `eslint-config-next@16`.
4. Validar Turbopack, CSS Modules e `next/font`.
5. Rodar `npm audit` de novo; a vulnerabilidade crítica deve sumir.

| Subagente | Modelo | Tarefa |
|---|---|---|
| `Plan` | opus | Cruzar os guias de migração 13→16 e React 19 com o código |
| `general-purpose` | sonnet | Executar o plano até build e lint verdes |
| `general-purpose` | opus | Só se preciso: bug de build, hidratação ou Turbopack |
| `revisor-profundo` | opus | Revisar o diff e o `npm audit` |

### Fase 2: Tailwind 4
- `npx @tailwindcss/upgrade`, troca para `@tailwindcss/postcss`, remoção do `autoprefixer` e revisão do `.flex-col` manual do `globals.css`.

| Subagente | Modelo | Tarefa |
|---|---|---|
| `general-purpose` | sonnet | Rodar a migração |
| `revisor` | sonnet | Conferir utilities renomeadas (impacto só visual) |

### Fase 3: animações, com `motion` no lugar do gsap
Decisão aprovada: trocar framer-motion por `motion` (imports de `motion/react`, mesma API) e **substituir o gsap pelo `motion`**, desde que as animações fiquem iguais. Com uma biblioteca só, o site carrega cerca de 25 KB (gzip) a menos de JavaScript.

Animações do gsap e como ficam no `motion`:

| Onde | Hoje (gsap) | No `motion` |
|---|---|---|
| `magnetic.tsx` | `quickTo` em x/y seguindo o ponteiro, volta ao centro com `elastic.out(1, 0.3)` | `useMotionValue` + `useSpring` em x/y. A volta elástica vira uma mola com pouco amortecimento (`damping` baixo), que passa do centro e oscila antes de parar |
| `projects.tsx`: modal | `quickTo` em `left`/`top`, 0,8 s, `power3` | `useMotionValue` + `useSpring` animando `x`/`y` (transform) |
| `projects.tsx`: cursor | `quickTo`, 0,5 s, `power3` | Mesmo padrão, com mola mais rápida |
| `projects.tsx`: rótulo do cursor | `quickTo`, 0,45 s, `power3` | Mesmo padrão, com mola um pouco mais rápida que a do cursor, para manter o leve atraso entre os dois |

Ganhos além do peso:
- **Sem re-render:** os `useMotionValue` atualizam o estilo direto, sem re-renderizar o React a cada movimento do mouse.
- **`transform` no lugar de `left`/`top`:** o modal e o cursor passam a animar `x`/`y`. Hoje animam `left`/`top`, o que força o navegador a recalcular o layout a cada quadro.
- **Limpeza automática:** os listeners que hoje vazam no `magnetic.tsx` deixam de existir, porque o `motion` limpa sozinho.
- **React 19:** o problema do StrictMode com o gsap deixa de existir.

**Diferença a validar:** o gsap usa curvas de tempo fixo (`power3` em 0,8 s), e o `useSpring` usa física de mola. O movimento fica parecido, mas não idêntico por definição. Os parâmetros da mola (`stiffness`, `damping`, `mass`) são ajustados até ficar igual ao olho.

Como fazer:
1. Criar uma página temporária `/lab`, que não vai para produção, com a versão gsap e a versão `motion` de cada animação lado a lado.
2. Ajustar as molas até as duas ficarem iguais ao olho, e então o Guilherme compara e aprova.
3. **Se aprovar:** trocar nos componentes, remover o `gsap` do `package.json` e apagar a página `/lab`.
4. **Se alguma não ficar igual:** só essa animação continua no gsap, atualizado para 3.15 com `useGSAP` do `@gsap/react`, e o gsap passa a carregar só no componente que usa.

| Subagente | Modelo | Tarefa |
|---|---|---|
| `general-purpose` | sonnet | Migrar framer-motion para `motion` e criar a página `/lab` com as duas versões |
| `general-purpose` | sonnet | Ajustar as molas no navegador, com a skill `run`, até ficarem iguais ao gsap |
| `general-purpose` | sonnet | Depois da aprovação: trocar nos componentes, remover o gsap e a página `/lab` |
| `revisor` | opus | Revisar a fidelidade das animações, a limpeza de efeitos e o tamanho do JavaScript antes e depois |

**Feito:** com molas suavizadas a pedido do Guilherme (o efeito magnético passa ~8% do alvo em vez dos 37% do elástico do gsap). O `/lab` foi usado para a aprovação e apagado.

### Fase 4: idiomas, pre-loader, performance, segurança, acessibilidade e SEO

#### 4.1 Site inteiro bilíngue, com rotas por idioma
Decisão aprovada: trocar a tradução no navegador por rotas `/en` e `/pt` (`app/[lang]` com `generateStaticParams`).

Como funciona:
1. **Primeira visita:** o `proxy.ts` do Next 16 (antigo `middleware`) roda no servidor antes da página. Ele lê o cabeçalho `Accept-Language` do navegador: se começar com `pt`, redireciona para `/pt`; senão, para `/en`. Em seguida, grava o cookie `lang`.
   - Como a detecção é no servidor, a página já chega no idioma certo, sem esperar JavaScript e sem piscar.
   - Usamos cookie, e não `sessionStorage`, porque só o cookie é lido pelo servidor. Ele vale por 1 ano.
2. **Visitas seguintes:** o cookie tem prioridade sobre o idioma do navegador.
3. **Troca de idioma:** uma bandeira no topo à direita, dentro do menu fixo, leva para a rota do outro idioma e atualiza o cookie.
   - As bandeiras são SVG inline (Brasil e EUA), sem imagem extra para baixar.
   - Têm `aria-label` ("Mudar para português" / "Switch to English") e `hreflang`, para funcionar com leitor de tela.

Além disso:
- Cada idioma vira HTML estático, já com o texto certo. Isso acaba com o piscar e o CLS do `LocaleProvider`.
- O `<html lang>` fica correto, e o Google indexa as duas versões (`hreflang` e `alternates` no metadata).
- Todos os textos (banner, menu, projetos, pre-loader, 404 e metadata) vão para os `locale.json`.
- O `LocaleProvider` com `localStorage` e o `storage-manage.ts` saem: o idioma vem só da rota (e do cookie no `proxy.ts`). Um idioma inválido na URL cai no 404, então não sobra valor salvo no navegador para validar (hoje um `localStorage` inválido quebra a página).
- O pre-loader não tem texto. Ao criar `app/[lang]/layout.tsx`, mova para lá o `<PreLoader />`, o `<PreLoaderSignal />` e o `suppressHydrationWarning` do `<html>`. A bandeira usa `<a href>` com navegação completa, para o layout não remontar com o `<script>` do pre-loader.

**Feito (29/11/2026):**
- Título: "The Wizard of **Development**" / "O Mago do **Desenvolvimento**" (o EN foi ajustado pelo Guilherme na 4.3).
- O `global-not-found` funcionou no Next 16.4.6 sem flag experimental.
- O `proxy.ts` escolhe o primeiro idioma `pt` ou `en` pela ordem de `q` do `Accept-Language`.
- Pendência resolvida na 4.4: o domínio fica fixo em `src/config/site.ts`.
- Pendências para a 4.3:
  - SEO 92 e acessibilidade 90 no Lighthouse;
  - o menu sem `href`;
  - as imagens de `public/assets/image/skills/` ficaram sem uso.

| Subagente | Modelo | Tarefa |
|---|---|---|
| `Plan` | opus | Desenhar as rotas, o `proxy.ts`, o cookie e a estrutura dos `locale.json` |
| `general-purpose` | sonnet | Implementar, mover os textos e criar a bandeira no menu |
| `testador` | sonnet | Testar o redirecionamento com `Accept-Language` pt e en, com e sem cookie, e a troca pela bandeira |
| `revisor` | opus | Revisar se sobrou texto fixo, hidratação e redirecionamento |

#### 4.2 Pre-loader que acompanha o carregamento real
Intenção: a barra é um poder sendo carregado. Conforme o carregamento avança, o poder fica mais forte. Ao chegar em 100%, ele dispara uma mágica, o pre-loader some e o site entra.

Como medir o progresso de verdade:
- A barra avança por marcos reais, cada um com um peso:
  1. HTML pronto (`DOMContentLoaded`);
  2. fontes carregadas (`document.fonts.ready`);
  3. imagens visíveis da primeira tela decodificadas;
  4. JavaScript hidratado;
  5. `window.load`.
- Entre um marco e outro, a barra avança devagar sozinha, para nunca parecer travada.
- O vídeo do hero não entra na conta: ele carrega depois, com o site já aberto.

Para não deixar o site pesado:
- O pre-loader precisa estar no HTML inicial, animado com CSS e um script inline pequeno. Se dependesse do framer-motion, só apareceria depois que o JavaScript carregasse, e não teria como mostrar esse carregamento.
- O site é renderizado por baixo do pre-loader, já pronto. A mágica só revela o que já está lá.
- Duração mínima de cerca de 0,8 s, para a animação não virar um piscar em conexão rápida.
- Teto de cerca de 3 s: se algo travar, a mágica dispara mesmo assim.
- Aparece só na primeira visita da sessão; ao trocar de idioma ou voltar à página, o site abre direto.
- Com `prefers-reduced-motion`, vira um fade simples.

Animação, em três estágios ligados ao progresso:
1. **Carregando:** brilho fraco e partículas lentas.
2. **Quase cheio:** a cor fica mais intensa, a barra pulsa e as partículas aceleram.
3. **Disparo:** flash e explosão a partir da barra, que se abre e revela o site.

Tudo com `transform`, `opacity` e filtros leves em SVG ou CSS. Sem canvas pesado nem imagens.

| Subagente | Modelo | Tarefa |
|---|---|---|
| `Plan` | opus | Desenhar a medição do progresso, os estágios da animação e como ela convive com a CSP |
| `general-purpose` | sonnet | Implementar o pre-loader |
| `general-purpose` | sonnet | Testar no navegador com rede rápida e com 3G simulado, e medir com Lighthouse |
| `revisor` | opus | Revisar impacto no LCP, o teto de tempo e o `prefers-reduced-motion` |

Você valida a animação no navegador antes do commit.

**Feito (adiantada antes da 4.1):** em `src/shared/components/pre-loader/`.
- Mínimo de 1 s e teto de 3 s.
- Quando passa 0,9 s sem um marco novo, a barra avança sozinha, até no máximo 90%.
- O clarão radial virou um anel de choque, porque o clarão travava o processador (TBT de 700–1500 ms).
- O `page-fade.tsx` foi apagado: o conteúdo entrava com opacidade 0, e isso segurava o LCP.

#### 4.3 Em paralelo, depois da 4.2
| Subagente | Modelo | Tarefa |
|---|---|---|
| `general-purpose` | sonnet | **Assets:** comprimir o vídeo para até 3 MB (WebM e MP4), `poster` leve, carregar depois do conteúdo e não carregar no celular nem com economia de dados; PNG → WebP/AVIF com `next/image` |
| `general-purpose` | sonnet | **Segurança:** headers no `next.config` (CSP com hash do script inline do pre-loader, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors`) e favicon |
| `general-purpose` | sonnet | **Acessibilidade:** menu com `<button>` ou `href`, botão "More work", foco visível, `prefers-reduced-motion` |
| `revisor-profundo` | opus | Revisar os três diffs juntos, com foco nos headers de segurança |

**Antes de implementar a CSP:** o Next injeta scripts inline que mudam a cada build. Uma CSP só com o hash do pre-loader quebra a hidratação. Escolher entre `'unsafe-inline'` com o resto da CSP endurecido, nonce via `proxy.ts` (deixa a página dinâmica) ou hashes calculados depois do build.

Pendências que entram aqui:
- favicon com 404 (`/assets/favicon.ico` não existe);
- texto alternativo das imagens dos projetos;
- título cortado em telas de 412 px;
- links do menu sem `href`.

**Feito (29/11/2026):**
- **Segurança:**
  - A CSP usa `'unsafe-inline'` no `script-src`, porque os scripts inline do Next mudam a cada build. Nonce tiraria o HTML estático, e hash junto com `'unsafe-inline'` faria o navegador ignorar o `'unsafe-inline'`. O risco é baixo: o site não recebe entrada do usuário e não carrega scripts de terceiros.
  - Headers: HSTS (2 anos, sem `preload` até definir o domínio), `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, COOP e `poweredByHeader: false`.
  - Cache de 1 ano em `/assets/*`.
  - Cookie `lang` com `Secure` também atrás de proxy.
- **Vídeo:**
  - Foi de 25 MB para um loop de 18 s com crossfade de 1 s na emenda. Desktop: 1,3 MB em AV1 ou 2,7 MB em MP4 (720p). Celular: 478 KB em AV1 ou 929 KB em MP4 (544×960, vertical).
  - O primeiro quadro é o poster (8 a 21 KB), e o vídeo assume no mesmo quadro.
- **Imagens e arquivos:**
  - As imagens dos projetos foram de 6,5 MB em PNG para 116 KB em AVIF/WebP, sem `next/image`.
  - O favicon foi de 224 KB para 4 KB.
  - Saíram `skills/`, `logo192` e `logo512`.
- **Acessibilidade:**
  - Menu com âncoras.
  - Um único `h1`, com `h2`/`h3` abaixo.
  - Foco visível.
  - Contraste das datas da experiência.
  - Título com `clamp` cabendo em 412 px.
  - "More work" virou link para o GitHub.
- **Projetos:** o modal ficou só para mouse. No toque, pilha de cards com scroll scrubbing (comportamento inspirado na seção "What we do" da cuberto.com, com conteúdo próprio), com descrição e link de cada projeto. A altura do corpo e as cores do card são exceções aprovadas à regra de `transform`/`opacity`.
- **Idioma:** a bandeira mostra o idioma atual e abre um menu com os idiomas.

#### 4.4 SEO
A base do SEO já vem das etapas anteriores: HTML estático com texto (4.1), `hreflang` (4.1) e site rápido (metas de performance, que o Google usa no ranking). Esta etapa completa o resto.

- **Metadata por idioma:** `generateMetadata` em `app/[lang]` com título e descrição escritos para busca, nos dois idiomas. O título segue o headline do LinkedIn: "Guilherme Pimenta | Senior Front End Engineer". A descrição parte do resumo do LinkedIn (7+ anos, Angular, React, Next.js, Design Systems, setor financeiro cooperativo). Inclui `canonical` e `alternates` (`en`, `pt` e `x-default`).
- **Prévia de link:** OpenGraph e Twitter Card com imagem gerada no build (`opengraph-image.tsx` com `next/og`), uma por idioma. É o que aparece quando o link é enviado no WhatsApp, LinkedIn ou e-mail para um cliente.
- **Arquivos para o Google:** `app/sitemap.ts` com as duas rotas e `app/robots.ts` apontando para o sitemap.
- **Dados estruturados:** JSON-LD do tipo `Person` (nome, cargo, links do GitHub e LinkedIn), para o Google entender de quem é o site.
- **HTML semântico:**
  - um único `<h1>` por página, com hierarquia `h1 → h2 → h3`;
  - `<header>`, `<main>`, `<section>` e `<footer>`;
  - `alt` descritivo e traduzido em cada imagem de projeto;
  - links externos dos projetos com texto descritivo.
- **Pre-loader:** o conteúdo continua no HTML por baixo dele, então o Google lê a página inteira mesmo com a animação na frente.
- **Depois do deploy:** cadastrar o domínio no Google Search Console e enviar o sitemap. Esse passo é do Guilherme; o agente entrega o roteiro.

Domínio final: `https://guilhermeprp.vercel.app`.

| Subagente | Modelo | Tarefa |
|---|---|---|
| `Explore` | haiku | Listar títulos, imagens, links e textos fixos que afetam SEO, com arquivo e linha |
| `general-purpose` | sonnet | Implementar metadata, OpenGraph, sitemap, robots, JSON-LD e corrigir o HTML |
| `general-purpose` | sonnet | Rodar Lighthouse SEO nas duas rotas e validar o JSON-LD |
| `revisor` | sonnet | Conferir que nenhum texto de SEO ficou só em um idioma |

**Feito (29/11/2026):**
- **Domínio:** `https://guilhermeprp.vercel.app`, fixo em `src/config/site.ts`, junto com o GitHub e o LinkedIn. Em preview da Vercel (`VERCEL_ENV=preview`), sai `noindex` e o `robots.txt` bloqueia tudo.
- **Metadata:** título e descrição nos dois idiomas, canonical, hreflang (`x-default` → `/en`, porque `/` é um redirect), OpenGraph, Twitter e `theme-color`.
- **Imagem de compartilhamento:** gerada no build por idioma (`[lang]/opengraph-image.tsx`), com Lora em WOFF e licença OFL ao lado, em cerca de 95 KB.
- **`sitemap.xml` e `robots.txt`.**
- **JSON-LD:** `Person`, `WebSite` e `ProfilePage`.
- **HTML:** `header`, `main` e `footer`. O zoom do pre-loader passou para a `div.pl-stage`.
- **JS no navegador:** nenhum novo.
- **Depois do deploy:**
  - Search Console: propriedade de prefixo de URL, meta de verificação num commit pequeno e envio do sitemap;
  - conferir um preview com `curl -I` e o `robots.txt`;
  - testar a prévia no LinkedIn Post Inspector, no WhatsApp e no Rich Results Test.

### Fase 5: infra
| Subagente | Modelo | Tarefa |
|---|---|---|
| `general-purpose` | sonnet | Prettier, GitHub Actions (lint, `tsc --noEmit`, build, `npm audit` falhando em vulnerabilidade alta, Lighthouse CI com as metas), Dependabot |
| `testador` | sonnet | Teste smoke com Playwright: as duas rotas carregam e a troca PT/EN funciona |
| direto | — | Atualizar o README com as versões finais |
| `revisor-profundo` | opus | Revisão final da branch antes do PR |

**Feito (29/11/2026):**
- **Formatação:** Prettier com tab e sem `;`, EditorConfig e `.gitattributes` com LF. O código todo foi formatado num commit só, que o `git blame` ignora (`.git-blame-ignore-revs`). O `package.json` fica com espaços para o npm não reindentar o lock.
- **Typecheck:** `next typegen && tsc --noEmit`, que funciona num clone limpo, sem build.
- **Teste smoke:** 7 testes com Playwright no Chrome instalado: redirect de `/` pelo idioma e pelo cookie, `/en` e `/pt` sem erro no console, troca pela bandeira gravando o cookie e saída do pre-loader.
- **CI** (`.github/workflows/ci.yml`): `npm audit` (falha em alta), formatação, lint, tipos, build, smoke e Lighthouse CI (mediana de 3 por rota, limites em `lighthouserc.json`). Roda em PR, push na `master` e toda segunda. Actions fixadas por SHA.
- **Dependabot:** npm semanal com espera de 7 dias e grupos; Actions mensal.
- **Node 22** (`.nvmrc` e `engines`).
- **Acessibilidade:** contraste do número dos cards de projeto de 3,69 para 5,7:1.

### Fase 6: visual e transições
Depois da base pronta e medida, deixar o site mais atrativo, sem sair das metas de performance.
- Transições criativas entre seções e na troca de idioma (por exemplo, a View Transitions API).
- Revisão do hero, da lista de projetos e da linha do tempo.
- Atualizar a lista de projetos. Depende das informações do Guilherme. As experiências já foram atualizadas na Fase 0.
- No desktop, um jeito de chegar ao site de cada projeto (hoje o link "Explorar mais" só existe no toque).
- Trazer o JS inicial para a meta de 150 KB (hoje 204 KB; o CI trava em 210 KB).
- Avaliar uma seção "Sobre" com o resumo do LinkedIn: 7+ anos de experiência, Design Systems, performance e segurança, e o foco atual em IA (padrões e skills para assistentes de código, RAG, MCP, agentes).

| Subagente | Modelo | Tarefa |
|---|---|---|
| `Plan` | opus | Propor duas ou três direções de transição para o Guilherme escolher |
| `general-purpose` | sonnet | Implementar a direção escolhida |
| `general-purpose` | sonnet | Testar no navegador e rodar o Lighthouse |
| `revisor` | opus | Revisar performance das animações e `prefers-reduced-motion` |

**Feito (30/11/2026):** as escolhas visuais foram feitas em labs descartáveis (`/[lang]/lab/...`, nunca commitados) com três opções cada.
- **JS:** o `motion` saiu, trocado por molas próprias (`src/shared/lib/spring.ts`) e CSS. O JS inicial caiu de 204 para cerca de 149 KB, e o CI agora trava em 160 KB. A meta de 150 KB foi alcançada.
- **Direção "Fio de energia":** entradas ao rolar (`.reveal`), barra de leitura que continua a do pre-loader, linha do tempo da experiência que acende com a rolagem e view transition na troca de idioma, com a bandeira girando. Tudo em CSS, com o estado padrão visível.
- **Projetos:** no desktop, cada linha leva ao site do projeto. Cada projeto mostra o tipo e as tecnologias no lugar de "Design e Desenvolvimento".
- **Fontes:** Roboto 900 nos títulos; Lora só no título do hero e na capitular.
- **Seção Sobre:** frase de apresentação e quatro pilares (Design Systems, Performance, Segurança, IA no desenvolvimento).
- **Hero:** `svh`, título que não passa por baixo do menu, indicador de rolagem em forma de mouse e o feitiço "Traço da varinha" na entrada do título (só CSS).
- **Identidade "Códex Anotado":** títulos como capítulos ("Cap. I · Sobre"), capitular, divisor com estrela, anel na bolinha do emprego atual e brasão da torre do mago no rodapé e na 404. Ornamentos em branco, sem dourado.
- **Ajustes depois do fechamento (30/11/2026):**
  - 404 num idioma só.
  - Títulos de seção em Cinzel.
  - Brasão da torre do mago no lugar do selo GP.
  - Projetos sem `{ }` no hover e sem o botão "Mais projetos no GitHub".
  - Direção de rolagem "Grimório vivo" (`.turn-*` e saída do hero).
  - Cantoneiras e brilho da capitular removidos.
- **Correções:** menu acima do hero, hover dos projetos invertendo o fundo e as da revisão final (nome acessível dos links, título do hero, efeito magnético com reduced-motion).

## Medições
| Quando | Performance | SEO | LCP | CLS | INP | JS inicial | Primeira carga |
|---|---|---|---|---|---|---|---|
| Fase 0 (antes) | 66 | 91 | 3,3 s | 0,806 | — (TBT 38 ms) | 161 KB | 8,7 MB (≈ 495 KB sem o vídeo) |
| Fases 1 + 3 + 4.2 | 100 | 91 | 0,9 s | 0 | — (TBT 50 ms) | 196 KB | ≈ 8,0 MB |
| Fase 4.1 (`/en` e `/pt`) | 100 | 92 | 0,91 s | 0 | — (TBT 24–41 ms) | 192 KB | — |
| Fase 4.3 (`/en` e `/pt`) | 100 | 100 | 0,9 s | 0 | — (TBT 20–30 ms) | 193 KB | ≈ 290 KB até abrir + 479 KB de vídeo depois (celular); 1,6 MB com o vídeo (desktop) |
| Fase 4.4 (`/en` e `/pt`) | 100 | 100 | 0,9 s | 0 | — (TBT 20–30 ms) | 193 KB | ≈ 290 KB até abrir |
| Fase 5 (LHCI, `/en` e `/pt`) | 100 | 100 | 0,9 s | 0 | — (TBT 23–24 ms) | 204 KB | ≈ 310 KB até abrir + 491 KB de vídeo |
| Fase 6 (LHCI, `/en` e `/pt`) | 100 | 100 | 1,1 s | 0 | — | ≈ 149 KB | — |
| Fase 7, névoa (LHCI, `/en` e `/pt`) | 99 | 100 | 1,09 s | 0 | — (TBT 52 ms) | ≈ 145 KB | ≈ 293 KB (celular), sem vídeo |

Na Fase 5, o JS subiu 11 KB por causa da pilha de projetos no toque (scroll do `motion`). Na Fase 6, a saída do `motion` trouxe o JS para cerca de 149 KB, e o CI passou a travar em 160 KB. O LCP subiu de 0,9 para 1,1 s com a seção Sobre e continua dentro da meta; a linha da Fase 6 foi medida antes do feitiço do hero e da Códex, e o LHCI do PR confirma os números finais.

Nas Fases 4.3 e 4.4, Accessibility e Best Practices deram 100. No desktop, o LCP foi 0,3 s (H1).

Como medir: Lighthouse **13.6** (o 12 falha com o Chrome atual), modo mobile, mediana de 3 execuções sobre `next start`. Na Fase 0, Accessibility deu 89 e Best Practices deu 96.

Leitura da linha de base:
- **CLS de 0,806** (a meta é 0,1) é o pior ponto. O principal culpado é o SVG do pre-loader (`loading_bg`), com 15 deslocamentos, somado aos textos que entram vazios. As Fases 4.1 e 4.2 atacam os dois.
- **O vídeo é 94% do peso.** Ele é baixado logo na abertura, mesmo no celular (Fase 4.3).
- **JavaScript (161 KB)** está perto da meta de 150 KB. A troca do gsap pelo `motion` (Fase 3) deve trazer para baixo dela.
- **Depois das Fases 1, 3 e 4.2:** o JS (196 KB) ainda está acima da meta de 150 KB, por causa do runtime do React 19 e do Next 16.
- **Depois da Fase 2:** `npm audit` sem vulnerabilidades, inclusive nas ferramentas de desenvolvimento.
- **Acessibilidade e SEO:** o Lighthouse aponta contraste insuficiente, ordem dos títulos, `<ul>` com filhos inválidos e links sem `href`.

## Checklist
- [x] Fase 0: base limpa e medição inicial (28/11/2026)
- [x] Fase 1: Next 16 + React 19 (29/11/2026)
- [x] Fase 2: Tailwind 4 (29/11/2026)
- [x] Fase 3: animações (29/11/2026)
- [x] Fase 4: idiomas, pre-loader, performance, segurança, acessibilidade e SEO (29/11/2026)
- [x] Fase 5: infra (29/11/2026)
- [x] Fase 6: visual e transições (30/11/2026)
- [ ] Fase 7: identidade visual (em andamento: névoa, paleta, Sobre, cursor e grimório feitos; faltam Experiência, Projetos, epílogo, grão de filme e docs finais)
