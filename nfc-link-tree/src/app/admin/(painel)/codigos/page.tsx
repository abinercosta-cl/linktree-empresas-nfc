import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import { TIPOS_CODIGO } from "@/lib/codigos-fisicos";
import SeloAtivo from "@/app/admin/_componentes/SeloAtivo";
import { botaoPrimario, botaoSecundario, card } from "@/app/admin/_componentes/estilos";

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
          <p className="text-sm text-slate-400">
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
        <ul className="flex flex-col gap-3">
          {codigos.map((c) => (
            <li key={c.id} className={`${card} p-4 flex flex-wrap items-center justify-between gap-3`}>
              <div className="min-w-0">
                <p className="font-mono font-semibold truncate">{c.codigo}</p>
                <p className="text-sm text-slate-400 truncate">
                  {TIPOS_CODIGO[c.tipo].nome}
                  {c.apelido && ` · ${c.apelido}`}
                  {" · "}
                  {c.empresa ? (
                    <span className="text-slate-200">
                      {c.empresa.nome}
                      {!c.empresa.ativo && " (inativa)"}
                    </span>
                  ) : (
                    <span className="italic">sem dono</span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <SeloAtivo ativo={c.ativo} />
                <Link href={`/admin/codigos/${c.id}/editar`} className={`${botaoSecundario} !py-1.5 text-xs`}>
                  Editar
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
