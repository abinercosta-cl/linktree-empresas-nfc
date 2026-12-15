import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import AcaoForm from "@/app/admin/_componentes/AcaoForm";
import CamposCodigo from "@/app/admin/_componentes/CamposCodigo";
import { botaoPrimario, campo, card, rotulo } from "@/app/admin/_componentes/estilos";
import { criarCodigo } from "@/app/admin/_acoes/codigos";
import { CODIGO_MAX } from "@/lib/codigos-fisicos";

export default async function NovoCodigoPage() {
  // Só ADMIN cria códigos; CLIENTE recebe 404.
  await exigirPapelAdmin();
  const empresas = await prisma.empresa.findMany({
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, slug: true, ativo: true },
  });

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <Link href="/admin/codigos" className="text-xs text-slate-400 hover:text-white">
          ← Voltar para códigos físicos
        </Link>
        <h1 className="text-2xl font-bold tracking-tight mt-1">Novo código</h1>
        <p className="text-sm text-slate-400">
          Depois de criar, você preenche os links do Google e do Instagram e copia as URLs para imprimir.
        </p>
      </div>

      <AcaoForm action={criarCodigo} className={`${card} p-6 flex flex-col gap-5`}>
        <label className="flex flex-col gap-1">
          <span className={rotulo}>Código</span>
          <input
            name="codigo"
            required
            maxLength={CODIGO_MAX}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            placeholder="ex: auto-car"
            className={`${campo} font-mono`}
          />
          <span className="text-xs text-slate-500">Vai na URL impressa (/r/código) e não pode ser trocado depois.</span>
        </label>
        <CamposCodigo empresas={empresas} />
        <button type="submit" className={`${botaoPrimario} self-start`}>
          Criar código
        </button>
      </AcaoForm>
    </div>
  );
}
