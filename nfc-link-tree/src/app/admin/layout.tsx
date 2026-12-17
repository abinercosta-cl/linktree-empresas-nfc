import type { Metadata } from "next";

// Layout raiz de /admin (inclui /admin/login): só metadados.
// A proteção fica em (painel)/layout.tsx, que não envolve a tela de login;
// se ficasse aqui, /admin/login redirecionaria para si mesmo em loop.
// O manifest e o ícone de tela inicial ficam só aqui, para valer apenas no painel
// (ver app/admin.webmanifest/route.ts).
export const metadata: Metadata = {
  title: "Painel | NFC Link Tree",
  robots: { index: false, follow: false },
  manifest: "/admin.webmanifest",
  icons: { apple: [{ url: "/icons/admin-apple-180.png", sizes: "180x180", type: "image/png" }] },
  appleWebApp: { capable: true, title: "Admin", statusBarStyle: "black-translucent" },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
