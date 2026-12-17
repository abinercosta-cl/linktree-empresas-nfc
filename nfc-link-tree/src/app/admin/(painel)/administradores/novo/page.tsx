import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import AcaoForm from "@/app/admin/_componentes/AcaoForm";
import CamposPapel from "@/app/admin/_componentes/CamposPapel";
import { alvoToque, botaoPrimario, campo, card, rotulo } from "@/app/admin/_componentes/estilos";
import { criarAdministrador } from "@/app/admin/_acoes/administradores";

export default async function NovoAdministradorPage() {
  // Só ADMIN gerencia administradores; CLIENTE recebe 404.
  await exigirPapelAdmin();

  const empresas = await prisma.empresa.findMany({
    where: { ativo: true },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, slug: true },
  });

  return (
    <div className="flex flex-col gap-6 max-w-md">
      <div>
        <Link href="/admin/administradores" className={`${alvoToque} text-xs text-slate-400 hover:text-white transition-colors`}>
          ← Voltar para administradores
        </Link>
        <h1 className="text-2xl font-bold tracking-tight mt-1">Novo administrador</h1>
        <p className="text-sm text-slate-400">Passe a senha para a pessoa por um canal seguro.</p>
      </div>

      <AcaoForm action={criarAdministrador} className={`${card} p-6 flex flex-col gap-4`}>
        <label className="flex flex-col gap-1.5">
          <span className={rotulo}>Nome</span>
          <input name="nome" required maxLength={120} className={campo} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={rotulo}>Email</span>
          <input name="email" type="email" required autoComplete="off" className={campo} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={rotulo}>Senha (mínimo 8 caracteres)</span>
          <input name="senha" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={campo} />
        </label>
        <CamposPapel empresas={empresas} />
        <button type="submit" className={`${botaoPrimario} self-start`}>
          Criar administrador
        </button>
      </AcaoForm>
    </div>
  );
}
