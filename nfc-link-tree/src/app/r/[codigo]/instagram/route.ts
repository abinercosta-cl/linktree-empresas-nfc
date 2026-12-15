import { DOMINIOS_INSTAGRAM, responderCodigo, urlPermitida } from "@/lib/codigos-fisicos";

// QR do Instagram. O link é revalidado aqui, além do painel, para que um valor
// fora de instagram.com nunca vire redirecionamento.
export async function GET(_: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return responderCodigo(codigo, (c) =>
    urlPermitida(c.linkInstagram, DOMINIOS_INSTAGRAM) ? c.linkInstagram : null,
  );
}
