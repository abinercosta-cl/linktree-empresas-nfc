"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma, TipoCodigo } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import { ErroValidacao, executarAcao, texto, type EstadoAcao } from "@/lib/validacao";
import {
  CODIGO_MAX,
  DOMINIOS_GOOGLE,
  DOMINIOS_INSTAGRAM,
  codigoValido,
  urlPermitida,
} from "@/lib/codigos-fisicos";

// Códigos físicos são só para ADMIN. Cada ação checa o papel no servidor: um
// CLIENTE que chame a ação direto (sem a tela) recebe 404.

function lerCodigo(formData: FormData): string {
  const codigo = texto(formData, "codigo").toLowerCase();
  if (!codigoValido(codigo)) {
    throw new ErroValidacao(
      `Código inválido: use de 2 a ${CODIGO_MAX} caracteres em kebab-case (letras minúsculas, números e hífens, ex: coringa-01).`,
    );
  }
  return codigo;
}

function lerTipo(formData: FormData): TipoCodigo {
  const tipo = texto(formData, "tipo");
  if (tipo !== TipoCodigo.DEDICADO && tipo !== TipoCodigo.CORINGA) throw new ErroValidacao("Tipo inválido.");
  return tipo;
}

function lerApelido(formData: FormData): string | null {
  const apelido = texto(formData, "apelido");
  if (apelido.length > 80) throw new ErroValidacao("Apelido pode ter no máximo 80 caracteres.");
  return apelido || null;
}

async function lerEmpresaId(formData: FormData): Promise<string | null> {
  const empresaId = texto(formData, "empresaId") || null;
  if (empresaId) {
    const empresa = await prisma.empresa.findUnique({ where: { id: empresaId }, select: { id: true } });
    if (!empresa) throw new ErroValidacao("Empresa não encontrada.");
  }
  return empresaId;
}

function lerLink(formData: FormData, campo: string, nome: string, dominios: readonly string[]): string | null {
  const url = texto(formData, campo);
  if (!url) return null;
  if (url.length > 2000) throw new ErroValidacao(`${nome} pode ter no máximo 2000 caracteres.`);
  if (!urlPermitida(url, dominios)) {
    throw new ErroValidacao(`${nome} deve começar com https:// e ser de ${dominios.join(", ")}.`);
  }
  return url;
}

function tratarCodigoDuplicado(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new ErroValidacao("Esse código já existe.");
  }
  throw error;
}

function revalidar(id?: string) {
  revalidatePath("/admin/codigos");
  if (id) revalidatePath(`/admin/codigos/${id}/editar`);
}

export async function criarCodigo(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  let novoId: string | undefined;

  const estado = await executarAcao(async () => {
    const data = {
      codigo: lerCodigo(formData),
      tipo: lerTipo(formData),
      apelido: lerApelido(formData),
      empresaId: await lerEmpresaId(formData),
    };
    const criado = await prisma.codigoFisico.create({ data, select: { id: true } }).catch(tratarCodigoDuplicado);
    novoId = criado.id;
    revalidar();
  });

  // Depois de criar, segue para a edição, onde ficam os links e as URLs para copiar.
  if (novoId) redirect(`/admin/codigos/${novoId}/editar`);
  return estado;
}

export async function atualizarCodigo(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  return executarAcao(async () => {
    const id = texto(formData, "id");
    const data = {
      tipo: lerTipo(formData),
      apelido: lerApelido(formData),
      empresaId: await lerEmpresaId(formData),
      linkGoogleAvaliacao: lerLink(formData, "linkGoogleAvaliacao", "Link de avaliação no Google", DOMINIOS_GOOGLE),
      linkInstagram: lerLink(formData, "linkInstagram", "Link do Instagram", DOMINIOS_INSTAGRAM),
    };
    const atualizado = await prisma.codigoFisico.updateMany({ where: { id }, data });
    if (atualizado.count === 0) throw new ErroValidacao("Código não encontrado.");
    revalidar(id);
  });
}

export async function alternarAtivoCodigo(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  return executarAcao(async () => {
    const id = texto(formData, "id");
    const atual = await prisma.codigoFisico.findUnique({ where: { id }, select: { ativo: true } });
    if (!atual) throw new ErroValidacao("Código não encontrado.");
    await prisma.codigoFisico.update({ where: { id }, data: { ativo: !atual.ativo } });
    revalidar(id);
  });
}

// Libera o código para outro cliente: sem empresa e sem links, ele volta a
// mostrar "não configurado". O código e o apelido ficam.
export async function desvincularCodigo(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  return executarAcao(async () => {
    const id = texto(formData, "id");
    const atualizado = await prisma.codigoFisico.updateMany({
      where: { id },
      data: { empresaId: null, linkGoogleAvaliacao: null, linkInstagram: null },
    });
    if (atualizado.count === 0) throw new ErroValidacao("Código não encontrado.");
    revalidar(id);
  });
}
