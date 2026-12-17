"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { texto, type EstadoAcao } from "@/lib/validacao";

// Aceita só caminhos internos do painel, evitando open redirect via callbackUrl:
// relativo, começando exatamente em /admin (não /administracao-falsa), sem "//"
// nem "\\" (que o navegador trataria como outro domínio), sem esquema nem
// caracteres de controle, e nunca a própria tela de login.
const DESTINO_ADMIN = /^\/admin(?:[/?#]|$)/;

function destinoSeguro(callbackUrl: string): string {
  if (callbackUrl.length > 500 || !DESTINO_ADMIN.test(callbackUrl)) return "/admin";
  if (callbackUrl.includes("//") || callbackUrl.includes("\\") || /[\u0000-\u001f\u007f]/.test(callbackUrl)) return "/admin";
  if (/^\/admin\/login(?:[/?#]|$)/.test(callbackUrl)) return "/admin";
  return callbackUrl;
}

export async function entrar(_: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  try {
    await signIn("credentials", {
      email: texto(formData, "email"),
      senha: String(formData.get("senha") ?? ""),
      redirectTo: destinoSeguro(texto(formData, "callbackUrl")),
    });
    return {};
  } catch (error) {
    // Mensagem única para email inexistente, senha errada ou excesso de tentativas.
    // O texto não diz qual dos dois errou, para não revelar emails cadastrados.
    if (error instanceof AuthError) {
      return {
        erro: "Email ou senha incorretos. Confira e tente de novo; depois de 5 tentativas erradas, espere 15 minutos.",
      };
    }
    throw error; // inclui o redirect de sucesso do signIn
  }
}

export async function sair() {
  await signOut({ redirectTo: "/admin/login" });
}
