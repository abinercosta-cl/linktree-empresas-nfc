> **Substituído (2026-12-14):** o model `Placa`, a rota `/p/[codigo]` e `/admin/placas` foram removidos em favor do `CodigoFisico` (`/r/[codigo]`, `/r/[codigo]/google`, `/r/[codigo]/instagram` e `/admin/codigos`). Este plano fica só como histórico; a Fase 4 (gerar-placas.ts) foi cancelada.

# Plano: placas físicas com QR dinâmico

> **Andamento (2026-12-11):**
> - **Feito:**
>   - Fase 1, model e migration (`bb7621f`), já aplicada no Neon;
>   - Fase 2, rota `/p/[codigo]` (`08aa42c`);
>   - Fase 3, `/admin/placas` (`00e9cc8`).
>   - Nada disso foi enviado ao GitHub.
> - **Falta:**
>   - Fase 4: `scripts/gerar-placas.ts`;
>   - Fase 5: verificação final.
> - **Ponto de partida da Fase 4:** `plans/placas-montagem-teste.cjs`. Ele já monta a placa em 300 dpi com `sharp`, com os QRs sobre fundo branco de 32,8 mm e os logos recortados do modelo; os dois QRs foram lidos pelo `zbarimg`. Ele lê o bitmap do modelo extraído com `pdfimages -png design/placas/generica.pdf`. O que falta nele:
>   - gravar os códigos no banco;
>   - usar a `NEXT_PUBLIC_SITE_URL`;
>   - cobrir o texto "QR CODES DEMONSTRATIVOS" do rodapé;
>   - gerar o PDF com o `pdf-lib`;
>   - salvar em `out/placas/placa-XX.*`.
> - **Dados de teste ainda no banco de produção (apagar depois do teste):**
>   - a empresa `empresa-ficticia-placas`, inativa, id `cmxihzlr900002xzlxzi53cef`;
>   - as placas `N7GVE5` (Google → google.com/maps) e `Y2JUB9` (Instagram → instagram.com/instagram).
>   - A imagem de teste está em `out/placas/teste/placa-teste.png`. Os QRs dela apontam para `http://192.168.0.134:3100`; para testar de novo, rode `npx next start -H 0.0.0.0 -p 3100` depois de um `npm run build`.

> **Revisão de 2026-12-11 (vale sobre o resto do documento):**
> - **Modelo:** `design/placas/generica.pdf`, idêntico ao `plaquinha_google_instagram_10x15cm.pdf`. É **um bitmap de 1024×1536 px** (≈260 dpi) que ocupa a página inteira, de 100×150 mm.
> - **Quadros confirmados pelo usuário:** um quadrado branco de **32,8 mm** com o QR novo em preto de 31,1 mm dentro, centrado em (288, 892) px no Google e em (736, 892) px no Instagram. Equivale a x 28,13 mm e 71,88 mm, y 87,11 mm, medidos do canto superior esquerdo.
> - **Escopo reduzido:**
>   - sem gravar Evento em `/p/[codigo]`;
>   - sem lista de placas na edição da empresa;
>   - sem sangria: a saída tem 10×15 cm;
>   - sem empresa e sem destino, a placa mostra "Placa não ativada";
>   - com destino, redireciona para ele.
> - **Montagem:** o PNG de 300 dpi (1181×1772 px) é montado com o `sharp` (já instalado), sobre a arte ampliada. O PDF sai com o `pdf-lib`, que coloca esse PNG numa página de 10×15 cm. O `pdftoppm` não é usado.
> - **Saída:** `out/placas/placa-XX.pdf` e `.png`, onde `XX` é o número sequencial da placa no lote.

## Objetivo principal

A Quantum imprime placas 10×15 cm com dois QR Codes (Google e Instagram) antes de saber para qual cliente elas vão. Quando uma placa é entregue, o ADMIN a vincula a uma empresa no painel e define para onde cada QR leva. O destino pode ser trocado depois sem reimprimir nada, e cada leitura entra nas métricas da empresa com origem "qr".

## Decisões tomadas neste plano (confirmar antes da Fase 1)

1. **Uma linha de `Placa` por QR, não por placa física.** O model tem um único `rotulo`/`destinoUrl`, mas a placa tem dois QRs com destinos diferentes. Então `gerar-placas.ts 10` cria **10 placas físicas = 20 códigos**: um com `rotulo = "Google"` e outro com `rotulo = "Instagram"`. Cada QR aponta para `{site-url}/p/{codigo}` com o código dele. Não é preciso nenhum campo novo.
2. **O Evento não é contado duas vezes.**
   - Com `destinoUrl` e empresa: a rota grava `Evento { tipo: "view", origem: "qr" }` no servidor e redireciona.
   - Só com empresa: a rota redireciona para `/{slug}?o=qr`, e o `TrackPageView` da página já grava a view com origem `qr`. A rota não grava nada.
   - Sem empresa: não grava nada.
3. **Redirect temporário (307), nunca permanente.** O destino de uma placa muda; um 308 ficaria guardado no navegador de quem escaneou.
4. **O PNG de 300 dpi sai do `pdftoppm`** (poppler-utils, programa do sistema já instalado nesta máquina). O PDF montado é rasterizado por `execFile`. Nem `pdf-lib` nem `sharp` rasterizam PDF, e o pedido proíbe libs novas além de `qrcode` e `pdf-lib`. Se o `pdftoppm` não existir, o script gera só o PDF e avisa.
5. **A sangria é criada pelo script.** O modelo atual (`design/plaquinha_google_instagram_10x15cm.pdf`) tem exatamente 100×150 mm, com MediaBox = TrimBox = BleedBox e nenhuma sangria. O script cria uma página de 106×156 mm, pinta o fundo de preto (a cor de fundo do modelo), desenha o modelo deslocado 3 mm e define TrimBox e BleedBox. O ideal continua sendo o designer exportar o modelo já com sangria; o script deve aceitar os dois casos (ver Fase 4).
6. **Os QRs de demonstração do modelo são cobertos.** O modelo já traz QRs com a legenda "QR CODES DEMONSTRATIVOS" e os logos do Google e do Instagram no centro. O script desenha um retângulo branco sobre cada QR de demonstração, desenha o QR novo com correção de erro `H` e reaplica o logo central, recortado do próprio modelo com `embedPage` e uma caixa de recorte. Se o recorte trouxer pedaços do QR antigo, o logo fica de fora.
7. **Onde fica o modelo:** copiar `design/plaquinha_google_instagram_10x15cm.pdf` para `design/placas/modelo.pdf`. A pasta `design/` hoje não é versionada; continua assim.

---

## Fase 0: Levantamento (feito pelo orquestrador em 2026-12-11)

> **Como serve ao objetivo:** fixa as APIs e os padrões que as outras fases copiam, para nada ser inventado.

**Fontes consultadas e conclusões**

| Assunto | Fonte | Conclusão |
|---|---|---|
| Padrão de Server Action | `src/app/admin/_acoes/administradores.ts` (criar e remover), `src/app/admin/_acoes/empresas.ts` (`adicionarLink`, l. ~226) | `"use server"`; `await exigirPapelAdmin()` **antes** de `executarAcao(async () => {...})`; validação com `texto`, `obrigatorio`, `validarUrl` e `ErroValidacao` de `@/lib/validacao`; depois `revalidatePath(...)` |
| Formulário | `src/app/admin/_componentes/AcaoForm.tsx` | Props `action`, `children`, `className`, `limparAoSalvar`, `confirmar`, `mensagemSucesso` |
| Estilos | `src/app/admin/_componentes/estilos.ts` | `card`, `rotulo`, `campo`, `botaoPrimario`, `botaoSecundario`, `botaoPerigo`, `selo` |
| Página só de ADMIN | `src/app/admin/(painel)/administradores/page.tsx` | `await exigirPapelAdmin()` no topo e lista com `prisma` direto |
| Menu do painel | `src/app/admin/(painel)/layout.tsx:33-36` | Link condicionado a `admin.role === "ADMIN"`; copiar o de "Administradores" |
| Edição da empresa | `src/app/admin/(painel)/empresas/[id]/editar/page.tsx` | Já tem o bloco "QR Code" (commit `8afa463`); as placas entram como seção read-only |
| Tela de sistema | `src/components/TelaSistema.tsx`, uso em `src/app/not-found.tsx` | `<TelaSistema titulo mensagem />`, Server Component |
| URL base | `src/lib/site-url.ts` | `getSiteUrl()`; no script exige `NEXT_PUBLIC_SITE_URL` no `.env` |
| Rotas e conflito com `/[empresa]` | `src/app/[empresa]/page.tsx`, `src/lib/validacao.ts:18` | `/p/[codigo]` tem segmento estático `p`, que vence `[empresa]`. Mesmo assim, incluir `"p"` em `SLUGS_RESERVADOS` |
| Proxy | `src/proxy.ts:22` | `matcher` cobre só `/admin`; `/p/*` fica pública sem mexer no proxy |
| Redirect no Next 16 | `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/redirect.md` e `02-guides/redirecting.md` | **Ler antes da Fase 2.** `redirect()` de `next/navigation` lança exceção (nada depois dele roda) e responde 307 em Server Component |
| Página dinâmica | `src/app/[empresa]/page.tsx` | `await connection()` de `next/server` para nunca prerenderizar |
| Evento | `prisma/schema.prisma` (`Evento`), `src/app/api/track/route.ts:96` | `prisma.evento.create({ data: { empresaId, tipo, linkId: null, origem } })` |
| Scripts com Prisma | `prisma.config.ts` (seed com `tsx`), `prisma/criar-admin.ts` | `tsx` instalado; scripts usam `import "dotenv/config"` e o próprio `PrismaClient`. Copiar o cabeçalho de `prisma/criar-admin.ts` |
| Modelo da placa | `pdfinfo -box design/plaquinha_google_instagram_10x15cm.pdf` | 1 página, 283,465 × 425,197 pt (100×150 mm), sem sangria. Sem texto extraível (tudo em curvas) |
| Quadros do modelo | render em 72 e 300 dpi (`pdftoppm`) | Caixas brancas: esquerda x 7,6–48,6 mm, direita x 51,6–92,5 mm, y 63–107 mm (do topo). Área do QR **aproximada**: ~31×31 mm em x ≈ 12 mm (esq.) e x ≈ 56 mm (dir.), y ≈ 71 mm do topo. **Calibrar na Fase 4** |
| Saída | `.gitignore:18` | `/out/` já é ignorado |
| `qrcode` | `node_modules/qrcode` 1.5.4 (instalado no commit `8afa463`) | `QRCode.toBuffer(texto, { type: "png", errorCorrectionLevel: "H", margin: 0, width })` |

**APIs permitidas do `pdf-lib`** (conferir em `node_modules/pdf-lib/cjs/api/PDFDocument.d.ts` e `PDFPage.d.ts` logo depois de instalar, na Fase 4):
`PDFDocument.load(bytes)`, `PDFDocument.create()`, `doc.embedPage(page, boundingBox?)`, `doc.embedPng(bytes)`, `doc.addPage([w, h])`, `page.drawRectangle({x, y, width, height, color})`, `page.drawPage(embedded, {x, y, width?, height?})`, `page.drawImage(img, {x, y, width, height})`, `page.setTrimBox(x, y, w, h)`, `page.setBleedBox(x, y, w, h)`, `rgb(r, g, b)`, `doc.save()`. O pdf-lib usa origem no **canto inferior esquerdo**, em pontos: 1 mm = 2,83465 pt.

**O que não fazer (vale para todas as fases)**
- Não usar `permanentRedirect` em `/p/[codigo]`.
- Não criar route handler (`route.ts`) para `/p/[codigo]`: a tela "Placa não ativada" precisa do `TelaSistema`, então é `page.tsx`.
- Não rodar `prisma migrate dev` direto: o `.env` aponta para o Neon de **produção** (ver Fase 1).
- Não instalar outra lib (canvas, puppeteer, pdfjs, `sharp` para PDF).
- Não criar tabela nem rota além de `Placa` e `/p/[codigo]`. `/admin/placas` é página do painel, pedida explicitamente.

---

## Fase 1: Model `Placa` e migration `add_placa`

> **Como serve ao objetivo:** sem uma linha por QR no banco, não há o que vincular nem redirecionar.

**O que implementar**
1. Em `prisma/schema.prisma`, copiar o formato de `RedeSocial` e adicionar:
   ```prisma
   model Placa {
     id         String   @id @default(cuid())
     codigo     String   @unique // 6 chars, alfabeto sem 0/O/1/I
     rotulo     String?  // "Google", "Instagram"...
     destinoUrl String?
     empresaId  String?
     empresa    Empresa? @relation(fields: [empresaId], references: [id], onDelete: SetNull)
     criadoEm   DateTime @default(now())

     @@index([empresaId])
   }
   ```
   e `placas Placa[]` em `Empresa`. O `@@index([empresaId])` é o mesmo de `Administrador`, para a lista na edição da empresa.
2. Gerar a migration **sem aplicar**: `npx prisma migrate dev --name add_placa --create-only`. Se o `migrate dev` reclamar de drift ou pedir reset, **parar**. Nesse caso, gerar o SQL com `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script` e salvar em `prisma/migrations/<timestamp>_add_placa/migration.sql`.
3. Revisar o SQL: só `CREATE TABLE "Placa"`, o índice único, o índice de `empresaId` e a FK com `ON DELETE SET NULL`.
4. **Pedir confirmação ao usuário** antes de `npx prisma migrate deploy`, que aplica no Neon de produção. O deploy só acrescenta uma tabela, mas o banco é o real.
5. Em `src/lib/validacao.ts:18`, incluir `"p"` em `SLUGS_RESERVADOS`.

**Verificação**
- `npx prisma migrate status`: up to date, 6 migrations.
- `npx prisma validate` e `npx tsc --noEmit` sem erros.
- Consulta só de leitura: nenhuma empresa com `slug = 'p'`.

**O que não fazer:** `migrate reset`, `db push` e editar migrations antigas.

---

## Fase 2: Rota `/p/[codigo]`

> **Como serve ao objetivo:** é o endereço gravado no QR impresso; é ela que torna o QR "dinâmico".

**O que implementar:** criar `src/app/p/[codigo]/page.tsx`, copiando a estrutura de `src/app/[empresa]/page.tsx` (`params` como Promise, `await connection()`) e de `src/app/not-found.tsx` (metadados e `TelaSistema`):

```
const codigo = (await params).codigo.toUpperCase();
if (!/^[A-HJ-NP-Z2-9]{6}$/.test(codigo)) notFound();   // nem consulta o banco
const placa = await prisma.placa.findUnique({ where: { codigo }, include: { empresa: { select: { id, slug, ativo } } } });
if (!placa) notFound();
const empresa = placa.empresa?.ativo ? placa.empresa : null;
if (placa.destinoUrl) {
  if (empresa) await prisma.evento.create({ data: { empresaId: empresa.id, tipo: "view", origem: "qr" } }).catch(() => {}); // telemetria não bloqueia o redirect
  redirect(placa.destinoUrl);
}
if (empresa) redirect(`/${empresa.slug}?o=qr`);
return <TelaSistema titulo="Placa não ativada" mensagem="Esta placa ainda não foi vinculada a uma empresa. Fale com quem a entregou." />;
```

- `metadata` com `robots: { index: false }`, como o 404.
- **Empresa desativada:** sem `destinoUrl`, cai em "Placa não ativada"; com `destinoUrl`, redireciona sem gravar Evento. O `/{slug}` de uma empresa desativada já dá 404, então redirecionar para lá não serviria.
- O regex usa o mesmo alfabeto do script (Fase 4): A–Z sem I e O, mais 2–9.

**Referências:** `redirect.md` e `redirecting.md` nos docs do Next (Fase 0); `src/app/[empresa]/page.tsx` para `connection()` e `notFound()`.

**Verificação** (com `npm run dev` e uma placa de teste criada à mão; apagar no fim):
- Código inválido (`/p/abc`, `/p/0OOOOO`): 404.
- Placa sem vínculo: 200 com "Placa não ativada".
- Placa com empresa e sem destino: 307 para `/{slug}?o=qr`.
- Placa com destino: 307 para a URL, e exatamente 1 `Evento` novo com `origem = 'qr'`.
- `/p/x` não cai na página de empresa.

**O que não fazer:** gravar Evento quando o redirect vai para `/{slug}?o=qr` (o `TrackPageView` já grava) e ler `searchParams`.

---

## Fase 3: Painel `/admin/placas` e lista na edição da empresa

> **Como serve ao objetivo:** é onde o ADMIN liga a placa entregue ao cliente e escolhe para onde cada QR leva.

**O que implementar**
1. Criar `src/app/admin/_acoes/placas.ts`, copiando o formato de `removerAdministrador` (exigência de papel fora, `executarAcao` dentro):
   - `atualizarPlaca(_, formData)`:
     - começa com `exigirPapelAdmin()` e lê `id`;
     - `empresaId` vazio vira `null`; se vier preenchido, confere que a empresa existe, como `lerPapel` em `administradores.ts:25`;
     - `rotulo` passa por `obrigatorio(..., 40)` quando preenchido, senão vira `null`;
     - `destinoUrl` passa por `validarUrl(...)` quando preenchido, senão vira `null`;
     - termina com `prisma.placa.update` e `revalidatePath("/admin/placas")`.
   - `desvincularPlaca(_, formData)`: `exigirPapelAdmin()`, depois `update` com `empresaId: null` e `destinoUrl: null`. O `rotulo` fica, porque descreve o QR impresso. Termina com `revalidatePath`.
   - Também revalidar a edição da empresa afetada: `revalidatePath("/admin/empresas/[id]/editar", "page")`.
2. Criar `src/app/admin/(painel)/placas/page.tsx`, copiando a estrutura de `administradores/page.tsx`:
   - `exigirPapelAdmin()` no topo;
   - `prisma.placa.findMany({ include: { empresa: { select: { nome: true } } }, orderBy: [{ empresaId: "asc" }, { codigo: "asc" }] })` e `prisma.empresa.findMany({ select: { id, nome, ativo }, orderBy: { nome: "asc" } })`, incluindo as inativas;
   - duas seções em `card`: **Livres** e **Vinculadas** (filtro em memória por `empresaId`);
   - por placa, um `AcaoForm` com `atualizarPlaca`: código em mono, `select` de empresa (opção vazia = livre), `input` de rótulo e `input` de destino com classe `campo`, e botão "Salvar" (`botaoPrimario`);
   - nas vinculadas, um `AcaoForm` com `desvincularPlaca`, `confirmar` e `botaoPerigo`;
   - o texto do topo explica: "Destino vazio → a placa abre a página da empresa".
3. Em `src/app/admin/(painel)/layout.tsx`, copiar o link "Administradores" (l. 33-36) para `/admin/placas` com o texto "Placas".
4. Em `src/app/admin/(painel)/empresas/[id]/editar/page.tsx`, buscar `prisma.placa.findMany({ where: { empresaId: id }, orderBy: { codigo: "asc" } })` e acrescentar uma seção "Placas", **só leitura**, depois do bloco "QR Code": código, rótulo e destino (ou "página da empresa"). O CLIENTE vê as placas dele, mas não edita. Se não houver placas, a seção não aparece.

**Verificação**
- `tsc`, `lint` e `build` sem erros.
- Como CLIENTE (teste por HTTP, no padrão da seção 4.8 do `RELATORIO_TECNICO.md`):
  - `/admin/placas` responde 404;
  - as duas actions respondem 404 e não alteram o banco;
  - o link "Placas" não aparece no menu.
- Como ADMIN:
  - vincular, definir rótulo e destino, e desvincular funcionam;
  - um destino `javascript:` ou `http://` sem https é recusado por `validarUrl`;
  - a placa aparece na edição da empresa.

**O que não fazer:** criar placa pelo painel (quem cria é o script) e liberar qualquer coisa de placas para o CLIENTE.

---

## Fase 4: Script `scripts/gerar-placas.ts`

> **Como serve ao objetivo:** produz os arquivos que vão para a gráfica, já com os códigos gravados no banco, prontos para vincular.

**Preparação**
- `npm install pdf-lib` e conferir as assinaturas listadas na Fase 0 nos `.d.ts`.
- `mkdir -p design/placas && cp design/plaquinha_google_instagram_10x15cm.pdf design/placas/modelo.pdf`.

**O que implementar** (copiar o cabeçalho de `prisma/criar-admin.ts`: `import "dotenv/config"`, `new PrismaClient()`, leitura de `process.argv` e `finally { await prisma.$disconnect() }`)
1. **Argumentos:** `npx tsx scripts/gerar-placas.ts <quantidade>`, com quantidade inteira de 1 a 200. Sem `NEXT_PUBLIC_SITE_URL`, o script para com erro: um QR apontando para localhost é placa perdida.
2. **Códigos:**
   - alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (32 caracteres, sem 0/O/1/I) e `crypto.randomInt`;
   - gerar `2 × quantidade` códigos e gravar com `prisma.placa.createMany({ data, skipDuplicates: true })`;
   - em seguida, `findMany` dos códigos pedidos para saber quais entraram e gerar de novo os que colidiram, até completar;
   - cada placa física vira um par: `{ rotulo: "Google" }` e `{ rotulo: "Instagram" }`.
3. **QR:** `QRCode.toBuffer(\`${site}/p/${codigo}\`, { type: "png", errorCorrectionLevel: "H", margin: 0, width: 1024 })`. 1024 px sobre ~31 mm dá mais de 800 dpi, de sobra para 300 dpi.
4. **PDF com sangria:**
   - `PDFDocument.load` do modelo e `embedPage` da página 1;
   - se o modelo **não** tiver sangria (MediaBox == TrimBox, o caso atual): criar uma página de 106×156 mm, `drawRectangle` preto na página inteira e `drawPage` do modelo em (3 mm, 3 mm);
   - se o modelo já tiver 106×156 mm: `drawPage` em (0, 0);
   - nos dois casos, `setTrimBox` e `setBleedBox` nas caixas corretas.
5. **Quadros:** criar as constantes `QUADROS = { google: { x, yTopo, lado }, instagram: {...} }` em mm, medidas do topo do modelo, e converter para a origem inferior do pdf-lib (`y = alturaPagina - (yTopo + lado)`, somando a sangria). Ponto de partida: `lado ≈ 31`, `google.x ≈ 12`, `instagram.x ≈ 56`, `yTopo ≈ 71`. **Calibrar:** renderizar a saída com `pdftoppm -r 150` e conferir que o QR novo cobre todo o QR de demonstração, sem invadir a borda da caixa. Ajustar e repetir.
6. **Montagem de cada quadro:** `drawRectangle` branco um pouco maior que o QR de demonstração, `drawImage` do QR e, opcionalmente, o logo central do modelo, recortado com `embedPage(paginaModelo, { left, bottom, right, top })` e redesenhado no centro com no máximo ~20% do lado. Se o logo sair com resto do QR antigo, desligar com uma constante `COM_LOGO = false`.
7. **Saída** em `out/placas/`:
   - `placa-<codGoogle>-<codInstagram>.pdf`;
   - `placa-<codGoogle>-<codInstagram>.png`, com `execFile("pdftoppm", ["-r", "300", "-png", "-singlefile", pdf, base])`. Se o `pdftoppm` faltar (`ENOENT`), avisar uma vez e seguir só com o PDF;
   - `placas.csv` com `codigoGoogle,codigoInstagram,arquivo`, para conferir na hora de vincular.

**Verificação**
- `npx tsx scripts/gerar-placas.ts 2` → 4 linhas novas em `Placa`, 2 PDFs, 2 PNGs e o CSV. Primeiro, **perguntar ao usuário se pode gravar no Neon de produção**; depois do teste, apagar as 4 placas pelos códigos do CSV.
- `pdfinfo -box` no PDF: MediaBox de 300,47 × 442,20 pt e TrimBox deslocada 8,5 pt.
- O PNG tem 1252 × 1843 px (106×156 mm a 300 dpi).
- `zbarimg` no PNG lê os dois QRs com as URLs `/p/<código>` certas.
- Conferência visual do PNG: QRs nos quadros, sem o QR de demonstração aparecendo e borda preta contínua na sangria.

**O que não fazer:** desenhar o QR com `drawSvgPath` (o PNG basta e é mais simples), usar `width` pequeno no QR e gravar códigos com 0/O/1/I.

---

## Fase 5: Verificação final

> **Como serve ao objetivo:** prova o caminho inteiro: placa impressa → leitura → destino certo → métrica na empresa.

1. **Ponta a ponta no dev:** gerar 1 placa, vincular o QR Google a uma empresa com `destinoUrl` de avaliação e deixar o Instagram só com a empresa. Ler os dois QRs do PNG com `zbarimg`, chamar as URLs com `curl -I` e conferir o 307 para o destino e para `/{slug}?o=qr`, e o Evento `origem = 'qr'` gravado só no primeiro.
2. **Buscas por anti-padrões:**
   - `grep -rn "permanentRedirect" src/app/p` deve vir vazio;
   - `grep -rn "new PrismaClient" src` deve vir vazio (só `scripts/` e `prisma/` podem);
   - `grep -n '"p"' src/lib/validacao.ts` deve mostrar o slug reservado;
   - o `package.json` tem só `pdf-lib` como dependência nova.
3. **Validação:** `npx tsc --noEmit`, `npm run lint` e `npm run build` sem erros, e `npx prisma migrate status` em dia.
4. **Regressões:** `/auto-car-tapecaria` 200, `/admin/login` 200, `/inexistente` 404 e o bloco "QR Code" da edição continua lá.
5. **Limpeza:** apagar as placas e os Eventos de teste pelos códigos e IDs anotados.
6. **Commits, um por fase**, sem push até o usuário pedir.

## Fora do escopo agora

Paginação ou busca em `/admin/placas`; criar placas pelo painel; métricas por placa (exigiria `placaId` em `Evento`); modelos de placa além do Google + Instagram; rate limit em `/p/*`; versionar `design/`.
