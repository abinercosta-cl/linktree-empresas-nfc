// Gera os arquivos de impressão das plaquinhas a partir dos CodigoFisico do banco.
//
// Uso (a partir da pasta nfc-link-tree, com DATABASE_URL e NEXT_PUBLIC_SITE_URL no .env):
//
//   npm run qrcodes                                              todos os códigos
//   npx tsx scripts/gerar-qrcodes.ts coringa-01 coringa-02       só os informados
//
// Saída em saida-qrcodes/: <codigo>/{google,instagram}.{svg,png} e tags-nfc.csv.
// O CSV sempre lista todos os códigos do banco, mesmo quando só alguns QRs são
// gerados, para uma execução parcial não apagar as outras linhas.
import "dotenv/config";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import jsQR from "jsqr";
import QRCode from "qrcode";
import sharp from "sharp";
import { LINKS_CODIGO } from "@/lib/codigos-fisicos";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/site-url";

const PASTA_SAIDA = path.resolve("saida-qrcodes");
const DESTINOS = Object.keys(LINKS_CODIGO); // google, instagram: mesmos nomes das rotas /r

const MARGEM = 4; // módulos brancos em volta do QR, mínimo da especificação
const ALTURA_TEXTO = 3; // faixa abaixo da margem, para o texto não invadir a área branca
const LARGURA_MM = 50; // só o tamanho inicial ao abrir o SVG; por ser vetor, escala à vontade
const PNG_PX = 2000;

// Tags que não usam /r/<codigo>: vão direto para a página da empresa.
const NFC_DIRETO: Record<string, string> = {
  "auto-car": "/auto-car-tapecaria",
};

function urlBase(): string {
  const base = getSiteUrl();
  const { hostname } = new URL(base);
  if (/^(localhost|.+\.localhost|127\..+|0\.0\.0\.0|\[::1\])$/.test(hostname)) {
    throw new Error(
      `A URL base é ${base}. QR impresso não pode apontar para localhost: ` +
        "defina NEXT_PUBLIC_SITE_URL no .env com a URL pública do site.",
    );
  }
  return base;
}

// Mesmo desenho nos dois formatos; só o tamanho declarado muda (mm para a
// gráfica, px para o PNG).
function montarSvgs(url: string, codigo: string): { impressao: string; previa: string } {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "Q" });
  const n = modules.size;

  // Um único path com um retângulo por sequência horizontal de módulos pretos.
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!modules.get(y, x)) continue;
      const inicio = x;
      while (x < n && modules.get(y, x)) x++;
      d += `M${inicio + MARGEM} ${y + MARGEM}h${x - inicio}v1h-${x - inicio}z`;
    }
  }

  const largura = n + MARGEM * 2;
  const altura = largura + ALTURA_TEXTO;
  const alturaMm = ((LARGURA_MM * altura) / largura).toFixed(3);
  const larguraPx = Math.round((PNG_PX * largura) / altura);
  // codigo é kebab-case (validado no painel), não precisa de escape no XML.
  const svg = (w: string, h: string) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${largura} ${altura}">
<rect width="${largura}" height="${altura}" fill="#ffffff"/>
<path d="${d}" fill="#000000" shape-rendering="crispEdges"/>
<text x="${largura / 2}" y="${largura + 1}" font-family="Arial, Helvetica, sans-serif" font-size="1.8" text-anchor="middle" fill="#000000">${codigo}</text>
</svg>
`;
  return {
    impressao: svg(`${LARGURA_MM}mm`, `${alturaMm}mm`),
    previa: svg(`${larguraPx}`, `${PNG_PX}`),
  };
}

// O PNG é renderizado do mesmo desenho do SVG: conferir um confere o outro.
async function gerarPng(svg: string, arquivo: string) {
  await sharp(Buffer.from(svg))
    .resize(PNG_PX, PNG_PX, { fit: "contain", background: "#ffffff" })
    .flatten({ background: "#ffffff" })
    .png()
    .toFile(arquivo);
}

async function lerQr(arquivo: string): Promise<string | null> {
  const { data, info } = await sharp(await readFile(arquivo))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? null;
}

function campoCsv(valor: string): string {
  return /[",\r\n]/.test(valor) ? `"${valor.replaceAll('"', '""')}"` : valor;
}

async function main() {
  const base = urlBase();
  const pedidos = [...new Set(process.argv.slice(2))];

  const todos = await prisma.codigoFisico.findMany({
    select: { codigo: true, apelido: true, ativo: true },
    orderBy: { codigo: "asc" },
  });
  if (todos.length === 0) throw new Error("Nenhum código físico cadastrado no banco.");

  const inexistentes = pedidos.filter((p) => !todos.some((c) => c.codigo === p));
  if (inexistentes.length > 0) {
    throw new Error(`Código não encontrado no banco: ${inexistentes.join(", ")}`);
  }
  const escolhidos = pedidos.length > 0 ? todos.filter((c) => pedidos.includes(c.codigo)) : todos;

  console.log(`URL base: ${base}`);
  const pngs: { arquivo: string; esperada: string }[] = [];

  for (const { codigo, ativo } of escolhidos) {
    if (!ativo) console.warn(`Aviso: ${codigo} está inativo no painel; o QR só funciona depois de ativar.`);
    const pasta = path.join(PASTA_SAIDA, codigo);
    await mkdir(pasta, { recursive: true });
    for (const destino of DESTINOS) {
      const esperada = `${base}/r/${codigo}/${destino}`;
      const { impressao, previa } = montarSvgs(esperada, codigo);
      const arquivo = path.join(pasta, `${destino}.png`);
      await writeFile(path.join(pasta, `${destino}.svg`), impressao);
      await gerarPng(previa, arquivo);
      pngs.push({ arquivo, esperada });
    }
  }

  const linhas = todos.map(({ codigo, apelido }) =>
    [codigo, apelido ?? "", `${base}${NFC_DIRETO[codigo] ?? `/r/${codigo}`}`].map(campoCsv).join(","),
  );
  await writeFile(
    path.join(PASTA_SAIDA, "tags-nfc.csv"),
    ["codigo,apelido,url_nfc", ...linhas].join("\n") + "\n",
  );

  let falhas = 0;
  for (const { arquivo, esperada } of pngs) {
    const lida = await lerQr(arquivo);
    const ok = lida === esperada;
    if (!ok) falhas++;
    console.log(
      `${ok ? "OK   " : "FALHA"} ${path.relative(".", arquivo)} -> ${lida ?? "(ilegível)"}` +
        (ok ? "" : ` | esperada: ${esperada}`),
    );
  }
  if (falhas > 0) throw new Error(`${falhas} de ${pngs.length} QRs não conferem. Não mande imprimir.`);
  console.log(`${pngs.length} QRs conferidos.`);
}

main()
  .catch((e) => {
    console.error("Erro ao gerar QR codes:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
