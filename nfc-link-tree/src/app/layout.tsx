import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { getSiteUrl } from '@/lib/site-url';
import { COR_TEMA } from '@/lib/tema';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: "NFC Link Tree — Quantum",
  description: "Páginas de contato por aproximação NFC",
};

// viewportFit "cover" deixa a página ir até as bordas do iPhone; as áreas do
// notch e do indicador de gestos são respeitadas com env(safe-area-inset-*).
// Sem maximumScale nem userScalable: o zoom com os dedos continua livre.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: COR_TEMA,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
