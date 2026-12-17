// Ordem: NEXT_PUBLIC_SITE_URL > VERCEL_URL > origem informada pelo chamador > localhost.
// No navegador, VERCEL_URL não existe; por isso o client component informa window.location.origin.
export function getSiteUrl(fallbackOrigin = "http://localhost:3000"): string {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : fallbackOrigin);

  return siteUrl.replace(/\/+$/, "");
}

// Endereço que vai gravado em tags NFC: precisa ser o de produção e durar para
// sempre. VERCEL_URL não serve (é de um deploy só, e os de preview têm proteção);
// VERCEL_PROJECT_PRODUCTION_URL é o domínio de produção, também nos previews.
// Sem nenhum dos dois (ex: next dev sem NEXT_PUBLIC_SITE_URL), devolve null.
export function getSitePublico(): string | null {
  const url =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return url ? url.replace(/\/+$/, "") : null;
}
