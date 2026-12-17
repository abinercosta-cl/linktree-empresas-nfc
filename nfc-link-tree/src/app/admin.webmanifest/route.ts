import type { MetadataRoute } from "next";
import { COR_TEMA } from "@/lib/tema";

// Manifest do painel (PWA leve, sem service worker), servido em
// /admin.webmanifest e ligado só pelas páginas de /admin (app/admin/layout.tsx).
// Não usamos app/manifest.ts porque ele é ligado em TODAS as páginas: quem
// adicionasse a página pública de uma empresa à tela inicial ganharia o atalho
// do painel. Fica fora de /admin para o proxy.ts não pedir login: o navegador
// busca o manifest sem cookies.
export const dynamic = "force-static";

const manifest: MetadataRoute.Manifest = {
  name: "Admin NFC Link Tree",
  short_name: "Admin",
  description: "Painel para configurar plaquinhas e tags NFC na hora da venda",
  id: "/admin",
  start_url: "/admin",
  scope: "/admin",
  display: "standalone",
  orientation: "portrait",
  lang: "pt-BR",
  background_color: COR_TEMA,
  theme_color: COR_TEMA,
  icons: [
    { src: "/icons/admin-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/admin-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    // O desenho fica dentro da zona segura de 80%: serve também como maskable.
    { src: "/icons/admin-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
};

export function GET() {
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
