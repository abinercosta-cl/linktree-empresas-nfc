import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import TelaSistema from "@/components/TelaSistema";

// Endereço gravado no QR das placas impressas. O destino é lido a cada acesso,
// então trocar o destino no painel muda a placa sem reimprimir.
// Mesmo alfabeto de scripts/gerar-placas.ts: A-Z e 2-9, sem 0/O/1/I.
const CODIGO_REGEX = /^[A-HJ-NP-Z2-9]{6}$/;

export const metadata: Metadata = {
  title: "Placa não ativada",
  robots: { index: false },
};

export default async function PlacaPage({ params }: { params: Promise<{ codigo: string }> }) {
  await connection();
  const codigo = (await params).codigo.toUpperCase();
  if (!CODIGO_REGEX.test(codigo)) notFound();

  const placa = await prisma.placa.findUnique({ where: { codigo }, select: { destinoUrl: true } });
  if (!placa) notFound();

  // 307 (temporário) de propósito: um 308 ficaria gravado no navegador de quem
  // escaneou e ignoraria as trocas de destino.
  if (placa.destinoUrl) redirect(placa.destinoUrl);

  return (
    <TelaSistema
      titulo="Placa não ativada"
      mensagem="Esta placa ainda não foi configurada. Fale com a empresa que a entregou."
    />
  );
}
