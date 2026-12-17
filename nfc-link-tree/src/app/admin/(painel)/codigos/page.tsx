import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import { TIPOS_CODIGO } from "@/lib/codigos-fisicos";
import ListaCodigos from "@/app/admin/_componentes/ListaCodigos";
import { botaoPrimario, card } from "@/app/admin/_componentes/estilos";

export default async function CodigosPage() {
  // Só ADMIN gerencia códigos físicos; CLIENTE recebe 404.
  await exigirPapelAdmin();

  const codigos = await prisma.codigoFisico.findMany({
    orderBy: [{ tipo: "asc" }, { codigo: "asc" }],
    include: { empresa: { select: { nome: true, ativo: true } } },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Códigos físicos</h1>
          <p className="text-sm text-slate-400 max-w-prose">
            Cada plaquinha leva /r/código (NFC), /r/código/google e /r/código/instagram. O destino é trocado aqui, sem reimprimir.
          </p>
        </div>
        <Link href="/admin/codigos/novo" className={botaoPrimario}>
          + Novo código
        </Link>
      </div>

      {codigos.length === 0 ? (
        <div className={`${card} p-8 text-center text-sm text-slate-400`}>Nenhum código cadastrado ainda.</div>
      ) : (
        <ListaCodigos
          codigos={codigos.map((c) => ({
            id: c.id,
            codigo: c.codigo,
            tipo: c.tipo,
            tipoNome: TIPOS_CODIGO[c.tipo].nome,
            apelido: c.apelido,
            ativo: c.ativo,
            empresa: c.empresa,
          }))}
        />
      )}
    </div>
  );
}
