import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import { TIPOS_CODIGO } from "@/lib/codigos-fisicos";
import { getSitePublico, getSiteUrl } from "@/lib/site-url";
import FluxoVender from "@/app/admin/_componentes/vender/FluxoVender";

export const metadata: Metadata = { title: "Vender | Painel" };

// Configurar uma plaquinha no balcão: placa, empresa, links, ativar e gravar a
// tag. Só ADMIN; CLIENTE recebe 404. Códigos e empresas são poucas dezenas,
// então vêm todos e a busca é feita no navegador.
export default async function VenderPage() {
  await exigirPapelAdmin();

  const [codigos, empresas] = await Promise.all([
    prisma.codigoFisico.findMany({
      orderBy: { codigo: "asc" },
      select: {
        id: true,
        codigo: true,
        tipo: true,
        apelido: true,
        ativo: true,
        linkGoogleAvaliacao: true,
        linkInstagram: true,
        empresa: { select: { id: true, nome: true, slug: true, ativo: true } },
      },
    }),
    prisma.empresa.findMany({
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, slug: true, ativo: true },
    }),
  ]);

  // A tag e os QRs impressos levam o domínio de produção, mesmo testando num
  // preview. Sem ele definido, a tela funciona, mas não deixa gravar tag.
  const sitePublico = getSitePublico();
  const siteUrl = sitePublico ?? getSiteUrl();

  return (
    <FluxoVender
      codigos={codigos.map((c) => ({ ...c, tipoNome: TIPOS_CODIGO[c.tipo].nome }))}
      empresas={empresas}
      siteUrl={siteUrl}
      enderecoProvisorio={!sitePublico}
      // Os QRs e tags impressos apontam para o site público. Em desenvolvimento
      // aceita também localhost, para testar com QRs gerados localmente.
      origem={{ host: new URL(siteUrl).host, aceitarLocalhost: process.env.NODE_ENV !== "production" }}
    />
  );
}
