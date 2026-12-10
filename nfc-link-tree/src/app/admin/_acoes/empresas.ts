"use server";

import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { put } from "@vercel/blob";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { exigirAcessoEmpresa, exigirAdmin, exigirPapelAdmin } from "@/lib/admin-sessao";
import { apagarAvatarAntigo, ehUrlDoBlob } from "@/lib/avatar-blob";
import { invalidarCacheEmpresa } from "@/lib/cache-empresa";
import {
  ErroValidacao,
  TIPOS_REDE_SOCIAL,
  executarAcao,
  obrigatorio,
  texto,
  validarCor,
  validarSlug,
  validarUrl,
  type EstadoAcao,
} from "@/lib/validacao";

// Toda ação começa conferindo a sessão: Server Actions são endpoints POST
// públicos, então a proteção do proxy.ts não basta sozinha.
// - Ações sobre uma empresa chamam exigirAcessoEmpresa(empresaId) antes de
//   alterar qualquer coisa (CLIENTE só mexe na própria empresa).
// - Ações que recebem só o id de um link ou rede social descobrem no banco a
//   empresa dona do item e então checam o acesso, para um CLIENTE não alterar
//   itens de outra empresa mandando um id qualquer.
// - Criar, ativar/desativar e mudar o slug de uma empresa é só para ADMIN.

const ESQUEMAS_LINK = ["http:", "https:", "mailto:", "tel:"];

// Lista fechada dos campos que o formulário de dados pode gravar: qualquer outro
// campo enviado (ex: ativo) é descartado. avatarUrl fica de fora de propósito:
// o avatar só é definido por upload (uploadAvatarEmpresa), e o Prisma não altera
// campos omitidos no update. O slug é lido à parte (lerSlug) porque só ADMIN o altera.
function lerDadosEmpresa(formData: FormData) {
  const bio = texto(formData, "bio");
  return {
    nome: obrigatorio(texto(formData, "nome"), "Nome", 120),
    bio: bio ? obrigatorio(bio, "Bio", 500) : null,
    corPrimaria: validarCor(texto(formData, "corPrimaria"), "Cor primária"),
    corFundo: validarCor(texto(formData, "corFundo"), "Cor de fundo"),
  };
}

function lerSlug(formData: FormData): string {
  return validarSlug(texto(formData, "slug").toLowerCase());
}

async function garantirSlugLivre(slug: string, ignorarId?: string) {
  const existente = await prisma.empresa.findUnique({ where: { slug }, select: { id: true } });
  if (existente && existente.id !== ignorarId) {
    throw new ErroValidacao(`O slug "${slug}" já está em uso por outra empresa.`);
  }
}

function tratarSlugDuplicado(error: unknown): never {
  // Corrida entre a checagem e a gravação: a constraint unique do banco decide.
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new ErroValidacao("Esse slug já está em uso por outra empresa.");
  }
  throw error;
}

async function slugDaEmpresa(empresaId: string): Promise<string> {
  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId }, select: { slug: true } });
  if (!empresa) throw new ErroValidacao("Empresa não encontrada.");
  return empresa.slug;
}

function lerOrdem(formData: FormData): number | null {
  const valor = texto(formData, "ordem");
  if (!valor) return null;
  const ordem = Number(valor);
  if (!Number.isInteger(ordem) || ordem < 0 || ordem > 9999) {
    throw new ErroValidacao("Ordem deve ser um número inteiro entre 0 e 9999.");
  }
  return ordem;
}

function lerTipoRede(formData: FormData): string {
  const tipo = texto(formData, "tipo");
  if (!(TIPOS_REDE_SOCIAL as readonly string[]).includes(tipo)) {
    throw new ErroValidacao("Tipo de rede social inválido.");
  }
  return tipo;
}

// ---------- Empresa ----------

export async function criarEmpresa(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  let novoId: string | undefined;

  const estado = await executarAcao(async () => {
    const dados = { ...lerDadosEmpresa(formData), slug: lerSlug(formData) };
    await garantirSlugLivre(dados.slug);
    const empresa = await prisma.empresa.create({ data: dados }).catch(tratarSlugDuplicado);
    novoId = empresa.id;
    invalidarCacheEmpresa(dados.slug);
  });

  if (novoId) redirect(`/admin/empresas/${novoId}/editar`);
  return estado;
}

export async function atualizarEmpresa(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const id = texto(formData, "id");
  const admin = await exigirAcessoEmpresa(id);
  return executarAcao(async () => {
    const slugAntigo = await slugDaEmpresa(id);
    // CLIENTE não muda o slug: mudar o endereço quebraria as tags NFC e os QR
    // Codes já impressos. O slug enviado é descartado em silêncio (o campo vem
    // desabilitado na tela, então nem é enviado), e o resto da edição é salvo.
    const slug = admin.role === "ADMIN" ? lerSlug(formData) : slugAntigo;
    const dados = { ...lerDadosEmpresa(formData), slug };
    await garantirSlugLivre(slug, id);
    await prisma.empresa.update({ where: { id }, data: dados }).catch(tratarSlugDuplicado);
    // Slug alterado: invalida o antigo (passa a 404) e o novo (pode ter um 404 em cache).
    invalidarCacheEmpresa(slugAntigo, slug);
  });
}

// Só ADMIN ativa/desativa: um CLIENTE poderia tirar a própria página do ar.
// O botão nem aparece para ele; uma chamada direta recebe 404.
export async function alternarAtivoEmpresa(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirPapelAdmin();
  const id = texto(formData, "id");
  return executarAcao(async () => {
    const empresa = await prisma.empresa.findUnique({ where: { id }, select: { slug: true, ativo: true } });
    if (!empresa) throw new ErroValidacao("Empresa não encontrada.");
    await prisma.empresa.update({ where: { id }, data: { ativo: !empresa.ativo } });
    invalidarCacheEmpresa(empresa.slug);
  });
}

// ---------- Avatar ----------

const TIPOS_AVATAR = ["image/png", "image/jpeg", "image/jpg"];
const TAMANHO_MAX_AVATAR = 5 * 1024 * 1024; // 5MB
const LARGURA_MAX_AVATAR = 512;
// Teto de pixels decodificados (o padrão do sharp é ~268M): um PNG pequeno e
// muito comprimido pode ter dimensões enormes e esgotar a memória ao abrir.
const PIXELS_MAX_AVATAR = 4096 * 4096;

export type ResultadoUpload = { url?: string; erro?: string };

// Envia a imagem e já grava o avatarUrl na empresa, sem depender do "Salvar dados".
// Exige uma empresa existente: no cadastro, o avatar é enviado na página de edição,
// para onde criarEmpresa redireciona logo após criar.
export async function uploadAvatarEmpresa(formData: FormData): Promise<ResultadoUpload> {
  const empresaId = texto(formData, "empresaId");
  await exigirAcessoEmpresa(empresaId);
  let url: string | undefined;

  const estado = await executarAcao(async () => {
    const arquivo = formData.get("arquivo");
    if (!(arquivo instanceof File) || arquivo.size === 0) {
      throw new ErroValidacao("Selecione um arquivo de imagem.");
    }
    if (!TIPOS_AVATAR.includes(arquivo.type)) {
      throw new ErroValidacao("Formato não suportado: envie uma imagem PNG, JPEG ou JPG.");
    }
    if (arquivo.size > TAMANHO_MAX_AVATAR) {
      throw new ErroValidacao("A imagem deve ter no máximo 5MB.");
    }

    const empresa = await prisma.empresa.findUnique({
      where: { id: empresaId },
      select: { slug: true, avatarUrl: true },
    });
    if (!empresa) throw new ErroValidacao("Empresa não encontrada.");
    const { slug, avatarUrl: avatarAntigo } = empresa;

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      console.error("BLOB_READ_WRITE_TOKEN não configurado: upload de avatar indisponível.");
      throw new ErroValidacao("Upload de imagens não está configurado no servidor.");
    }

    const entrada = Buffer.from(await arquivo.arrayBuffer());
    // O mimetype vem do navegador e pode mentir: confere o formato real do conteúdo.
    // metadata() lê só o cabeçalho, sem decodificar os pixels; aqui o limite do
    // sharp não entra para a imagem grande receber a mensagem certa abaixo.
    const metadados = await sharp(entrada, { limitInputPixels: false })
      .metadata()
      .catch(() => undefined);
    const formatoReal = metadados?.format;
    if (formatoReal !== "png" && formatoReal !== "jpeg") {
      throw new ErroValidacao("O arquivo não é uma imagem PNG ou JPEG válida.");
    }
    if (!metadados?.width || !metadados.height || metadados.width * metadados.height > PIXELS_MAX_AVATAR) {
      throw new ErroValidacao("A imagem deve ter no máximo 4096 × 4096 pixels.");
    }

    const otimizada = await sharp(entrada, { limitInputPixels: PIXELS_MAX_AVATAR })
      .rotate() // aplica a orientação EXIF (fotos de celular) antes de descartar os metadados
      .resize({ width: LARGURA_MAX_AVATAR, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    const blob = await put(`avatars/${slug}-${Date.now()}.webp`, otimizada, {
      access: "public",
      contentType: "image/webp",
    });

    await prisma.empresa.update({ where: { id: empresaId }, data: { avatarUrl: blob.url } });
    invalidarCacheEmpresa(slug);
    url = blob.url;

    if (ehUrlDoBlob(avatarAntigo) && avatarAntigo !== blob.url) {
      await apagarAvatarAntigo(avatarAntigo);
    }
  });

  return url ? { url } : { erro: estado.erro };
}

// ---------- Links ----------

// Tetos por empresa: sem eles, um script repetindo a ação incha o banco e
// deixa a página pública e a de edição pesadas.
const MAX_LINKS_POR_EMPRESA = 50;
const MAX_REDES_POR_EMPRESA = 20;

export async function adicionarLink(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const empresaId = texto(formData, "empresaId");
  await exigirAcessoEmpresa(empresaId);
  return executarAcao(async () => {
    const slug = await slugDaEmpresa(empresaId);
    const label = obrigatorio(texto(formData, "label"), "Texto do link", 120);
    const url = validarUrl(texto(formData, "url"), "URL do link", ESQUEMAS_LINK);
    if ((await prisma.link.count({ where: { empresaId } })) >= MAX_LINKS_POR_EMPRESA) {
      throw new ErroValidacao(`Limite de ${MAX_LINKS_POR_EMPRESA} links por empresa atingido.`);
    }

    let ordem = lerOrdem(formData);
    if (ordem === null) {
      const ultimo = await prisma.link.aggregate({ where: { empresaId }, _max: { ordem: true } });
      ordem = (ultimo._max.ordem ?? -1) + 1;
    }

    await prisma.link.create({ data: { empresaId, label, url, ordem } });
    invalidarCacheEmpresa(slug);
  });
}

export async function atualizarLink(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirAdmin();
  return executarAcao(async () => {
    const id = texto(formData, "id");
    const link = await prisma.link.findUnique({
      where: { id },
      select: { empresaId: true, empresa: { select: { slug: true } } },
    });
    // Item inexistente: ADMIN vê a mensagem; CLIENTE recebe 404 como em item alheio.
    await exigirAcessoEmpresa(link?.empresaId ?? "");
    if (!link) throw new ErroValidacao("Link não encontrado.");

    await prisma.link.update({
      where: { id },
      data: {
        label: obrigatorio(texto(formData, "label"), "Texto do link", 120),
        url: validarUrl(texto(formData, "url"), "URL do link", ESQUEMAS_LINK),
        ordem: lerOrdem(formData) ?? 0,
      },
    });
    invalidarCacheEmpresa(link.empresa.slug);
  });
}

export async function removerLink(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirAdmin();
  return executarAcao(async () => {
    const id = texto(formData, "id");
    const link = await prisma.link.findUnique({
      where: { id },
      select: { empresaId: true, empresa: { select: { slug: true } } },
    });
    // Item inexistente: ADMIN vê a mensagem; CLIENTE recebe 404 como em item alheio.
    await exigirAcessoEmpresa(link?.empresaId ?? "");
    if (!link) throw new ErroValidacao("Link não encontrado.");
    // Eventos de clique do link são mantidos (linkId vira null pelo onDelete: SetNull).
    await prisma.link.delete({ where: { id } });
    invalidarCacheEmpresa(link.empresa.slug);
  });
}

// ---------- Redes sociais ----------

export async function adicionarRedeSocial(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const empresaId = texto(formData, "empresaId");
  await exigirAcessoEmpresa(empresaId);
  return executarAcao(async () => {
    const slug = await slugDaEmpresa(empresaId);
    if ((await prisma.redeSocial.count({ where: { empresaId } })) >= MAX_REDES_POR_EMPRESA) {
      throw new ErroValidacao(`Limite de ${MAX_REDES_POR_EMPRESA} redes sociais por empresa atingido.`);
    }
    await prisma.redeSocial.create({
      data: {
        empresaId,
        tipo: lerTipoRede(formData),
        url: validarUrl(texto(formData, "url"), "URL da rede social"),
      },
    });
    invalidarCacheEmpresa(slug);
  });
}

export async function atualizarRedeSocial(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirAdmin();
  return executarAcao(async () => {
    const id = texto(formData, "id");
    const rede = await prisma.redeSocial.findUnique({
      where: { id },
      select: { empresaId: true, empresa: { select: { slug: true } } },
    });
    // Item inexistente: ADMIN vê a mensagem; CLIENTE recebe 404 como em item alheio.
    await exigirAcessoEmpresa(rede?.empresaId ?? "");
    if (!rede) throw new ErroValidacao("Rede social não encontrada.");
    await prisma.redeSocial.update({
      where: { id },
      data: {
        tipo: lerTipoRede(formData),
        url: validarUrl(texto(formData, "url"), "URL da rede social"),
      },
    });
    invalidarCacheEmpresa(rede.empresa.slug);
  });
}

export async function removerRedeSocial(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await exigirAdmin();
  return executarAcao(async () => {
    const id = texto(formData, "id");
    const rede = await prisma.redeSocial.findUnique({
      where: { id },
      select: { empresaId: true, empresa: { select: { slug: true } } },
    });
    // Item inexistente: ADMIN vê a mensagem; CLIENTE recebe 404 como em item alheio.
    await exigirAcessoEmpresa(rede?.empresaId ?? "");
    if (!rede) throw new ErroValidacao("Rede social não encontrada.");
    await prisma.redeSocial.delete({ where: { id } });
    invalidarCacheEmpresa(rede.empresa.slug);
  });
}
