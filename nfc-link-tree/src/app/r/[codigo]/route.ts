import { responderCodigo } from "@/lib/codigos-fisicos";

// Tag NFC da plaquinha: leva para a página da empresa vinculada. ?o=nfc marca a
// origem da visita nas métricas (lido pelo TrackPageView).
export async function GET(request: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return responderCodigo(codigo, (c) => {
    const url = new URL(`/${c.slugEmpresa}`, request.url);
    url.searchParams.set("o", "nfc");
    return url.toString();
  });
}
