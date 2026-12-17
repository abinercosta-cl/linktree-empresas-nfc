import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import AcaoForm from "@/app/admin/_componentes/AcaoForm";
import { botaoPerigo, botaoPrimario, card, selo } from "@/app/admin/_componentes/estilos";
import { removerAdministrador } from "@/app/admin/_acoes/administradores";

const formatarData = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export default async function AdministradoresPage() {
  // Só ADMIN gerencia administradores; CLIENTE recebe 404.
  const adminAtual = await exigirPapelAdmin();

  const administradores = await prisma.administrador.findMany({
    orderBy: { criadoEm: "asc" },
    select: {
      id: true,
      nome: true,
      email: true,
      criadoEm: true,
      role: true,
      empresa: { select: { nome: true, slug: true } },
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Administradores</h1>
          <p className="text-sm text-slate-400">{administradores.length} com acesso ao painel.</p>
        </div>
        <Link href="/admin/administradores/novo" className={botaoPrimario}>
          + Novo administrador
        </Link>
      </div>

      <ul className="flex flex-col gap-3">
        {administradores.map((admin) => {
          const ehVoce = admin.id === adminAtual.id;
          return (
            <li key={admin.id} className={`${card} p-4 flex flex-wrap items-center justify-between gap-3`}>
              <div className="min-w-0">
                {/* flex-wrap: com nome longo, os selos descem para a linha de baixo em vez de serem cortados. */}
                <p className="font-semibold flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                  <span className="truncate min-w-0 max-w-full">{admin.nome}</span>
                  {ehVoce && <span className={`${selo} border-sky-500/30 bg-sky-500/10 text-sky-300`}>Você</span>}
                  {admin.role === "ADMIN" ? (
                    <span className={`${selo} border-white/10 bg-white/[0.04] text-slate-300`}>Admin Quantum</span>
                  ) : (
                    <span className={`${selo} border-amber-500/30 bg-amber-500/10 text-amber-300`}>Cliente</span>
                  )}
                </p>
                <p className="text-xs font-mono text-slate-400 truncate">{admin.email}</p>
                {admin.role === "CLIENTE" && (
                  <p className="text-xs text-slate-400 truncate">
                    {admin.empresa ? `${admin.empresa.nome} (/${admin.empresa.slug})` : "Sem empresa vinculada"}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-slate-500">desde {formatarData.format(admin.criadoEm)}</span>
                {!ehVoce && (
                  <AcaoForm
                    action={removerAdministrador}
                    confirmar={`Remover o acesso de ${admin.nome} (${admin.email})?`}
                    rotuloConfirmar="Remover acesso"
                    className="flex flex-col items-end gap-1"
                  >
                    <input type="hidden" name="id" value={admin.id} />
                    <button type="submit" className={`${botaoPerigo} !py-1.5 text-xs`}>
                      Remover
                    </button>
                  </AcaoForm>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
