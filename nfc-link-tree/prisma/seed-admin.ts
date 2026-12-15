import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { validarEmail, validarSenha } from "../src/lib/validacao";

// Garante o usuário ADMIN principal (equipe da Quantum) a partir do .env:
//   SEED_ADMIN_EMAIL, SEED_ADMIN_SENHA e, opcional, SEED_ADMIN_NOME.
// O repositório é público: email e senha nunca ficam no código.
//
// Só CRIA: se o email já existe, nada muda (nem senha, nem papel). Para trocar
// a senha de um admin existente, use o painel.
//
// Uso isolado: npx tsx prisma/seed-admin.ts
// Também roda dentro do seed completo (npx prisma db seed), se as variáveis existirem.

// Mesmo custo de prisma/criar-admin.ts e da Server Action de administradores.
const BCRYPT_CUSTO = 12;

export function temAdminNoEnv(): boolean {
  return Boolean(process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_SENHA);
}

export async function seedAdmin(prisma: PrismaClient) {
  // Mesmas regras do painel (src/lib/validacao.ts), com a dica do .env no erro.
  let email: string;
  let senha: string;
  try {
    email = validarEmail(process.env.SEED_ADMIN_EMAIL ?? "");
  } catch {
    throw new Error("Defina SEED_ADMIN_EMAIL no .env com um email válido.");
  }
  try {
    senha = validarSenha(process.env.SEED_ADMIN_SENHA ?? "");
  } catch {
    throw new Error("Defina SEED_ADMIN_SENHA no .env com 8 a 72 caracteres.");
  }
  // Os valores de exemplo do .env.example são públicos: um .env copiado sem
  // editar criaria um ADMIN com credenciais conhecidas.
  if (email === "voce@exemplo.com" || senha === "troque-por-uma-senha-forte") {
    throw new Error("SEED_ADMIN_EMAIL/SEED_ADMIN_SENHA ainda têm os valores de exemplo do .env.example; troque-os.");
  }
  const nome = (process.env.SEED_ADMIN_NOME ?? "").trim() || email.split("@")[0];

  const existente = await prisma.administrador.findUnique({ where: { email }, select: { role: true } });
  if (existente) {
    console.log(`Administrador ${email} já existe (papel ${existente.role}); nada foi alterado.`);
    if (existente.role !== "ADMIN") {
      console.warn("Atenção: esse email está como CLIENTE, não ADMIN. Ajuste em /admin/administradores.");
    }
    return;
  }

  const senhaHash = await bcrypt.hash(senha, BCRYPT_CUSTO);
  await prisma.administrador.create({ data: { email, senhaHash, nome, role: "ADMIN" } });
  console.log(`Administrador ADMIN criado: ${nome} <${email}>`);
}

// Execução direta: npx tsx prisma/seed-admin.ts
if (process.argv[1]?.endsWith("seed-admin.ts")) {
  const prisma = new PrismaClient();
  seedAdmin(prisma)
    .catch((e) => {
      console.error("Erro ao criar administrador:", e instanceof Error ? e.message : e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
