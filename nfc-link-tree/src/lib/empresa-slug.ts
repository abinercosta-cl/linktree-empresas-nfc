import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ErroValidacao } from "@/lib/validacao";

// Regras de "endereço livre" das empresas, usadas pela criação e edição de
// empresa (_acoes/empresas.ts) e pela venda (_acoes/vender.ts).

export async function garantirSlugLivre(slug: string, ignorarId?: string) {
  const existente = await prisma.empresa.findUnique({ where: { slug }, select: { id: true } });
  if (existente && existente.id !== ignorarId) {
    throw new ErroValidacao(`O slug "${slug}" já está em uso por outra empresa.`);
  }
}

export function tratarSlugDuplicado(error: unknown): never {
  // Corrida entre a checagem e a gravação: a constraint unique do banco decide.
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new ErroValidacao("Esse slug já está em uso por outra empresa.");
  }
  throw error;
}
