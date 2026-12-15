import type { TipoCodigo } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { criarPaleta } from "@/lib/paleta";
import { SLUG_REGEX } from "@/lib/validacao";

// Códigos físicos das plaquinhas de mesa. A plaquinha leva só /r/<codigo>
// (tag NFC), /r/<codigo>/google e /r/<codigo>/instagram (QRs); o destino é lido
// do banco a cada acesso, então trocar no painel muda a plaquinha sem reimprimir.

// Mesmo formato do slug de empresa (kebab-case, ex: coringa-01), sem a lista de
// slugs reservados: o código vive sob /r/ e não colide com rotas do app.
export const CODIGO_MAX = 60;

export function codigoValido(codigo: string): boolean {
  return codigo.length >= 2 && codigo.length <= CODIGO_MAX && SLUG_REGEX.test(codigo);
}

export const TIPOS_CODIGO: Record<TipoCodigo, { nome: string; descricao: string }> = {
  DEDICADO: { nome: "Dedicado", descricao: "impresso para um cliente" },
  CORINGA: { nome: "Coringa", descricao: "avulso, vinculado na venda" },
};

// Os dois links de cada código: campo no banco e domínios aceitos. Vale o
// domínio exato ou um subdomínio dele (www.google.com passa; google.com.evil.io
// e evilgoogle.com não). Usado pelas rotas /r e pela validação do painel.
export const LINKS_CODIGO = {
  google: {
    campo: "linkGoogleAvaliacao",
    nome: "Link de avaliação no Google",
    dominios: ["g.page", "google.com", "maps.app.goo.gl", "goo.gl", "search.google.com"],
  },
  instagram: {
    campo: "linkInstagram",
    nome: "Link do Instagram",
    dominios: ["instagram.com"],
  },
} as const;

export type RegraLink = (typeof LINKS_CODIGO)[keyof typeof LINKS_CODIGO];

// Evita open redirect: os links vão para o celular de quem escaneia a plaquinha.
// Checado ao salvar no painel E de novo ao redirecionar.
export function urlPermitida(url: string | null | undefined, dominios: readonly string[]): boolean {
  if (!url) return false;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  return dominios.some((d) => host === d || host.endsWith(`.${d}`));
}

type CodigoAtivo = { slugEmpresa: string; linkGoogleAvaliacao: string | null; linkInstagram: string | null };

// null quando o código não existe, está inativo, não tem empresa ou a empresa
// está inativa: todos esses casos caem na mesma tela de "não configurado".
async function buscarCodigoAtivo(codigoBruto: string): Promise<CodigoAtivo | null> {
  const codigo = codigoBruto.toLowerCase();
  if (!codigoValido(codigo)) return null;

  const registro = await prisma.codigoFisico.findUnique({
    where: { codigo },
    select: {
      ativo: true,
      linkGoogleAvaliacao: true,
      linkInstagram: true,
      empresa: { select: { slug: true, ativo: true } },
    },
  });
  if (!registro?.ativo || !registro.empresa?.ativo) return null;

  return {
    slugEmpresa: registro.empresa.slug,
    linkGoogleAvaliacao: registro.linkGoogleAvaliacao,
    linkInstagram: registro.linkInstagram,
  };
}

const SEM_CACHE = {
  "Cache-Control": "no-store, max-age=0",
  "X-Robots-Tag": "noindex",
};

const paleta = criarPaleta();

// Route Handler não renderiza componente React; esta é a versão em HTML puro
// da TelaSistema. Texto fixo, sem dados do banco nem detalhes técnicos, então é
// montado uma vez só.
const HTML_NAO_CONFIGURADO = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Código não configurado</title>
<style>
  html,body{margin:0;height:100%}
  body{display:flex;flex-direction:column;background:${paleta.fundo};color:${paleta.texto};
    font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:0 16px}
  main{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
    max-width:420px;margin:0 auto;padding:48px 0}
  h1{font-size:24px;line-height:32px;font-weight:500;margin:0}
  p{margin:8px 0 0;max-width:34ch;font-size:15px;line-height:22px;color:${paleta.textoSecundario}}
  footer{max-width:420px;width:100%;margin:0 auto;border-top:1px solid ${paleta.linha};padding:24px 0;
    text-align:center;font-size:12px;color:${paleta.textoApagado}}
</style>
</head>
<body>
<main>
  <h1>Este código ainda não foi configurado</h1>
  <p>Fale com a empresa que entregou esta plaquinha.</p>
</main>
<footer>NFC Link Tree · Quantum</footer>
</body>
</html>`;

// 307 (temporário) de propósito: um 301/308 ficaria gravado no navegador de
// quem escaneou e ignoraria as trocas de destino feitas no painel.
function redirecionar(url: string): Response {
  return new Response(null, { status: 307, headers: { ...SEM_CACHE, Location: url } });
}

function respostaNaoConfigurado(): Response {
  return new Response(HTML_NAO_CONFIGURADO, {
    status: 404,
    headers: { ...SEM_CACHE, "Content-Type": "text/html; charset=utf-8" },
  });
}

type ContextoRota = { params: Promise<{ codigo: string }> };

// Base das rotas /r: busca o código, escolhe o destino e cai no fallback em
// qualquer falha, inclusive erro de banco (logado só no servidor).
function rotaCodigo(destino: (c: CodigoAtivo, request: Request) => string | null) {
  return async function GET(request: Request, { params }: ContextoRota): Promise<Response> {
    try {
      const ativo = await buscarCodigoAtivo((await params).codigo);
      const url = ativo && destino(ativo, request);
      return url ? redirecionar(url) : respostaNaoConfigurado();
    } catch (error) {
      console.error("Erro ao resolver código físico", error);
      return respostaNaoConfigurado();
    }
  };
}

// Tag NFC: página da empresa vinculada. ?o=nfc marca a origem da visita nas
// métricas (lido pelo TrackPageView).
export const rotaEmpresa = () =>
  rotaCodigo((c, request) => {
    const url = new URL(`/${c.slugEmpresa}`, request.url);
    url.searchParams.set("o", "nfc");
    return url.toString();
  });

// QRs do Google e do Instagram. O link é revalidado aqui, além do painel, para
// que um valor fora dos domínios permitidos nunca vire redirecionamento.
export const rotaLink = (regra: RegraLink) =>
  rotaCodigo((c) => {
    const url = c[regra.campo];
    return urlPermitida(url, regra.dominios) ? url : null;
  });
