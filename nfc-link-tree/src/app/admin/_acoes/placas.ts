"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import { ErroValidacao, executarAcao, obrigatorio, texto, validarUrl, type EstadoAcao } from "@/lib/validacao";

// Placas são só para ADMIN: CLIENTE recebe 404. Quem cria placas é o script
// scripts/gerar-placas.ts; aqui só se vincula, edita e desvincula.

export async function atualizarPlaca(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  return executarAcao(async () => {
    const id = texto(formData, "id");
    const rotulo = obrigatorio(texto(formData, "rotulo"), "Rótulo", 40);
    const destino = texto(formData, "destinoUrl");
    // Só https: o destino vai para o celular de quem escaneia a placa.
    const destinoUrl = destino ? validarUrl(destino, "Destino", ["https:"]) : null;

    const empresaId = texto(formData, "empresaId") || null;
    if (empresaId) {
      const empresa = await prisma.empresa.findUnique({ where: { id: empresaId }, select: { id: true } });
      if (!empresa) throw new ErroValidacao("Empresa não encontrada.");
    }

    const atualizada = await prisma.placa.updateMany({ where: { id }, data: { rotulo, destinoUrl, empresaId } });
    if (atualizada.count === 0) throw new ErroValidacao("Placa não encontrada.");
    revalidatePath("/admin/placas");
  });
}

// O rótulo fica: ele descreve o QR impresso (Google, Instagram), não o cliente.
export async function desvincularPlaca(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  return executarAcao(async () => {
    const atualizada = await prisma.placa.updateMany({
      where: { id: texto(formData, "id") },
      data: { empresaId: null, destinoUrl: null },
    });
    if (atualizada.count === 0) throw new ErroValidacao("Placa não encontrada.");
    revalidatePath("/admin/placas");
  });
}
