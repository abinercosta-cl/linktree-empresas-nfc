import { prisma } from "@/lib/prisma";
import { criarPaleta } from "@/lib/paleta";

// Códigos físicos das plaquinhas de mesa. A plaquinha leva só /r/<codigo>
// (tag NFC), /r/<codigo>/google e /r/<codigo>/instagram (QRs); o destino é lido
// do banco a cada acesso, então trocar no painel muda a plaquinha sem reimprimir.

// Mesmo formato do slug de empresa: kebab-case minúsculo (ex: coringa-01).
export const CODIGO_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const CODIGO_MAX = 60;

export function codigoValido(codigo: string): boolean {
  return codigo.length >= 2 && codigo.length <= CODIGO_MAX && CODIGO_REGEX.test(codigo);
}

// Domínios aceitos em cada link. Vale o domínio exato ou um subdomínio dele
// (www.google.com passa; google.com.evil.io e evilgoogle.com não).
export const DOMINIOS_GOOGLE = ["g.page", "google.com", "maps.app.goo.gl", "goo.gl", "search.google.com"] as const;
export const DOMINIOS_INSTAGRAM = ["instagram.com"] as const;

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

export type CodigoAtivo = {
  slugEmpresa: string;
  linkGoogleAvaliacao: string | null;
  linkInstagram: string | null;
};

// null quando o código não existe, está inativo, não tem empresa ou a empresa
// está inativa: todos esses casos caem na mesma tela de "não configurado".
export async function buscarCodigoAtivo(codigoBruto: string): Promise<CodigoAtivo | null> {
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

// 307 (temporário) de propósito: um 301/308 ficaria gravado no navegador de
// quem escaneou e ignoraria as trocas de destino feitas no painel.
export function redirecionar(url: string | URL): Response {
  return new Response(null, { status: 307, headers: { ...SEM_CACHE, Location: url.toString() } });
}

const paleta = criarPaleta();

// Route Handler não renderiza componente React; esta é a versão em HTML puro
// da TelaSistema. Texto fixo, sem dados do banco nem detalhes técnicos.
export function respostaNaoConfigurado(): Response {
  const html = `<!DOCTYPE html>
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
  return new Response(html, {
    status: 404,
    headers: { ...SEM_CACHE, "Content-Type": "text/html; charset=utf-8" },
  });
}

// Base dos três Route Handlers: busca o código, escolhe o destino e cai no
// fallback em qualquer falha, inclusive erro de banco (logado só no servidor).
export async function responderCodigo(
  codigo: string,
  destino: (c: CodigoAtivo) => string | null,
): Promise<Response> {
  try {
    const ativo = await buscarCodigoAtivo(codigo);
    const url = ativo && destino(ativo);
    return url ? redirecionar(url) : respostaNaoConfigurado();
  } catch (error) {
    console.error("Erro ao resolver código físico", error);
    return respostaNaoConfigurado();
  }
}
