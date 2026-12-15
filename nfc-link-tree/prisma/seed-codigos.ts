import { PrismaClient, TipoCodigo } from "@prisma/client";

// Códigos físicos já impressos ou a imprimir, todos sem empresa: o vínculo é
// feito pelo painel em /admin/codigos. Upsert com update vazio: rodar de novo
// não duplica nem desfaz o que foi editado no painel.
// A Auto Car Tapeçaria fica de fora de propósito: o código "auto-car" dela é
// cadastrado pelo painel, já vinculado.
const CODIGOS: { codigo: string; tipo: TipoCodigo; apelido: string }[] = [
  { codigo: "pc-variedades", tipo: TipoCodigo.DEDICADO, apelido: "P&C Variedades" },
  { codigo: "coronel-mostarda", tipo: TipoCodigo.DEDICADO, apelido: "Coronel Mostarda" },
  ...[1, 2, 3, 4, 5].map((n) => ({
    codigo: `coringa-${String(n).padStart(2, "0")}`,
    tipo: TipoCodigo.CORINGA,
    apelido: "Coringa avulso",
  })),
];

export async function seedCodigos(prisma: PrismaClient) {
  for (const c of CODIGOS) {
    await prisma.codigoFisico.upsert({ where: { codigo: c.codigo }, update: {}, create: c });
  }
  console.log(`Códigos físicos garantidos: ${CODIGOS.map((c) => c.codigo).join(", ")}`);
}

// Execução direta: npx tsx prisma/seed-codigos.ts (só os códigos, sem o seed completo).
if (process.argv[1]?.endsWith("seed-codigos.ts")) {
  const prisma = new PrismaClient();
  seedCodigos(prisma)
    .catch((e) => {
      console.error("Erro ao gravar códigos físicos:", e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
