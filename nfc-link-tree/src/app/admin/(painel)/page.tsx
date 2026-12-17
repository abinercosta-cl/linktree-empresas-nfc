import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirAdmin } from "@/lib/admin-sessao";
import ListaEmpresas from "@/app/admin/_componentes/ListaEmpresas";
import { botaoPrimario, card } from "@/app/admin/_componentes/estilos";

export default async function AdminDashboard() {
  const admin = await exigirAdmin();

  // CLIENTE não vê a lista geral: vai direto para a própria empresa.
  if (admin.role === "CLIENTE") {
    if (admin.empresaId) redirect(`/admin/empresas/${admin.empresaId}/editar`);
    return (
      <div className={`${card} p-8 text-center text-sm text-slate-400`}>
        Sua conta não está vinculada a nenhuma empresa. Fale com a equipe da Quantum.
      </div>
    );
  }

  const empresas = await prisma.empresa.findMany({
    orderBy: { criadoEm: "desc" },
    select: {
      id: true,
      nome: true,
      slug: true,
      ativo: true,
      corPrimaria: true,
      _count: { select: { links: true } },
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Empresas</h1>
          <p className="text-sm text-slate-400">{empresas.length} cadastrada(s), ativas e inativas.</p>
        </div>
        <Link href="/admin/empresas/novo" className={botaoPrimario}>
          + Nova empresa
        </Link>
      </div>

      {empresas.length === 0 ? (
        <div className={`${card} p-8 text-center text-sm text-slate-400`}>Nenhuma empresa cadastrada ainda.</div>
      ) : (
        <ListaEmpresas
          empresas={empresas.map((e) => ({
            id: e.id,
            nome: e.nome,
            slug: e.slug,
            ativo: e.ativo,
            corPrimaria: e.corPrimaria,
            totalLinks: e._count.links,
          }))}
        />
      )}
    </div>
  );
}
