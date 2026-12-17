"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import { invalidarCacheEmpresa } from "@/lib/cache-empresa";
import { LINKS_CODIGO } from "@/lib/codigo-formato";
import { garantirSlugLivre, tratarSlugDuplicado } from "@/lib/empresa-slug";
import { ErroValidacao, executarAcao, exigirLink, obrigatorio, validarSlug, type EstadoAcao } from "@/lib/validacao";

// Ações da tela Vender (/admin/vender), só para ADMIN como os códigos físicos.
// Recebem objetos simples em vez de FormData, mas nada do que chega é confiável:
// todo campo é conferido aqui de novo, com as mesmas regras do resto do painel.

export type EmpresaVenda = { tipo: "existente"; id: string } | { tipo: "nova"; nome: string; slug: string };

export type DadosVenda = {
  codigoId: string;
  // Empresa que o código tinha quando a tela foi aberta. Se mudou desde então
  // (outra pessoa vinculou), a venda é recusada em vez de sobrescrever.
  empresaAtualId: string | null;
  empresa: EmpresaVenda;
  linkGoogleAvaliacao: string;
  linkInstagram: string;
};

function textoSeguro(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function lerEmpresa(empresa: unknown): EmpresaVenda {
  const e = (empresa ?? {}) as Record<string, unknown>;
  if (e.tipo === "existente") {
    const id = textoSeguro(e.id);
    if (!id) throw new ErroValidacao("Escolha a empresa.");
    return { tipo: "existente", id };
  }
  if (e.tipo === "nova") {
    return {
      tipo: "nova",
      nome: obrigatorio(textoSeguro(e.nome), "Nome da empresa", 120),
      slug: validarSlug(textoSeguro(e.slug).toLowerCase()),
    };
  }
  throw new ErroValidacao("Escolha a empresa.");
}

function tratarEmpresaAusente(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
    throw new ErroValidacao("Empresa não encontrada.");
  }
  throw error;
}

// Conferência do passo 2: avisa já na escolha se o endereço da empresa nova
// está tomado, em vez de só no fim. A venda confere de novo pela constraint.
export async function verificarSlugNovo(slugBruto: string): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  return executarAcao(() => garantirSlugLivre(validarSlug(textoSeguro(slugBruto).toLowerCase())));
}

// Vincula o código à empresa (existente ou criada aqui), grava os links e
// ativa código e empresa, tudo numa transação só: ou a plaquinha fica pronta,
// ou nada muda. O tipo do código (CORINGA/DEDICADO) não é alterado.
export async function venderCodigo(dados: DadosVenda): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  let slugVendido: string | null = null;

  const estado = await executarAcao(async () => {
    const codigoId = textoSeguro(dados?.codigoId);
    if (!codigoId) throw new ErroValidacao("Código não encontrado.");
    const empresaAtualId = textoSeguro(dados?.empresaAtualId) || null;
    const empresa = lerEmpresa(dados?.empresa);
    const linkGoogleAvaliacao = exigirLink(textoSeguro(dados?.linkGoogleAvaliacao), LINKS_CODIGO.google);
    const linkInstagram = exigirLink(textoSeguro(dados?.linkInstagram), LINKS_CODIGO.instagram);

    slugVendido = await prisma.$transaction(async (tx) => {
      // Empresa nova: a constraint unique do slug decide (P2002). Existente:
      // ativa direto, sem ler antes (P2025 se não existir mais).
      const destino =
        empresa.tipo === "nova"
          ? await tx.empresa
              .create({ data: { nome: empresa.nome, slug: empresa.slug, ativo: true }, select: { id: true, slug: true } })
              .catch(tratarSlugDuplicado)
          : await tx.empresa
              .update({ where: { id: empresa.id }, data: { ativo: true }, select: { id: true, slug: true } })
              .catch(tratarEmpresaAusente);

      // O filtro por empresaAtualId faz a conferência de concorrência no mesmo comando.
      const { count } = await tx.codigoFisico.updateMany({
        where: { id: codigoId, empresaId: empresaAtualId },
        data: { empresaId: destino.id, linkGoogleAvaliacao, linkInstagram, ativo: true },
      });
      if (count === 0) {
        throw new ErroValidacao("Este código foi alterado ou removido enquanto você preenchia. Volte ao passo 1 e escolha o código de novo.");
      }
      return destino.slug;
    });
  });

  if (slugVendido) {
    // A empresa pode ter sido criada ou ativada: a página pública muda. O
    // revalidatePath numa Server Action também limpa o cache do roteador no
    // navegador, então as outras telas do painel já abrem atualizadas.
    invalidarCacheEmpresa(slugVendido);
    revalidatePath("/admin/vender");
  }
  return estado;
}
