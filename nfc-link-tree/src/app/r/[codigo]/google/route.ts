import { DOMINIOS_GOOGLE, responderCodigo, urlPermitida } from "@/lib/codigos-fisicos";

// QR de avaliação no Google. O link é revalidado aqui, além do painel, para que
// um valor fora dos domínios do Google nunca vire redirecionamento.
export async function GET(_: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return responderCodigo(codigo, (c) =>
    urlPermitida(c.linkGoogleAvaliacao, DOMINIOS_GOOGLE) ? c.linkGoogleAvaliacao : null,
  );
}
