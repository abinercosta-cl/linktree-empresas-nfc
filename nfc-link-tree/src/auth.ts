import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { ipDoCliente } from "@/lib/ip-cliente";

declare module "next-auth" {
  interface Session {
    user: { id: string } & DefaultSession["user"];
  }
}

// Hash válido de uma senha aleatória: quando o email não existe, ainda rodamos
// bcrypt.compare contra ele para que o tempo de resposta não revele quais
// emails estão cadastrados.
const HASH_FICTICIO = "$2b$12$doyJslFevGrE6rNQtQva9eAkwUDYQYxRaCnsZG9nImmPsOLVT/Vhq";

const LOGIN_LIMITE = 5;
const LOGIN_JANELA_MS = 15 * 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Necessário fora da Vercel (ex: Render), onde o app roda atrás de um proxy.
  trustHost: true,
  // 30 dias sem uso até pedir login de novo: o painel é usado no celular, na
  // hora da venda. Com sessão JWT, o Auth.js reassina o cookie (e renova os 30
  // dias) a cada leitura da sessão, o que acontece em todo acesso a /admin pelo
  // proxy.ts; o updateAge só limita gravações de sessões em banco e aqui fica
  // como documentação. O papel e a existência do administrador continuam vindo
  // do banco a cada requisição (lib/admin-sessao.ts), então remover alguém tira
  // o acesso na hora, mesmo com o cookie ainda válido.
  // Cookie: httpOnly e sameSite=lax sempre, e secure (prefixo __Secure-) em
  // HTTPS, que são os padrões do Auth.js; não há override em `cookies`.
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  pages: { signIn: "/admin/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        senha: { label: "Senha", type: "password" },
      },
      async authorize(credentials, request) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const senha = String(credentials?.senha ?? "");
        if (!email || !senha) return null;

        // TODO: o contador fica na memória do processo (lib/rate-limit.ts). Na
        // Vercel cada instância serverless tem a sua memória e ela some quando a
        // instância é reciclada, então o limite real pode ser várias vezes
        // LOGIN_LIMITE. Para valer de verdade, mover para um armazenamento
        // compartilhado (ex: Upstash Redis ou uma tabela no Postgres).
        // Bloqueia o par IP + email após LOGIN_LIMITE tentativas na janela (força
        // bruta). Só pelo email, qualquer pessoa trancaria o administrador do lado
        // de fora errando a senha dele. A tentativa conta antes do bcrypt: se
        // contasse só depois, requisições paralelas passariam todas pela
        // conferência com o contador ainda baixo.
        const chave = `login:${ipDoCliente(request.headers)}:${email}`;
        if (!checkRateLimit(chave, LOGIN_LIMITE, LOGIN_JANELA_MS).allowed) return null;

        const admin = await prisma.administrador.findUnique({ where: { email } });
        const senhaOk = await bcrypt.compare(senha, admin?.senhaHash ?? HASH_FICTICIO);
        if (!admin || !senhaOk) return null;

        resetRateLimit(chave); // só as falhas devem acumular

        return { id: admin.id, name: admin.nome, email: admin.email };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) token.adminId = user.id;
      return token;
    },
    session({ session, token }) {
      if (typeof token.adminId === "string") session.user.id = token.adminId;
      return session;
    },
  },
});
