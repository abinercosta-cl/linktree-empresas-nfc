import type { TipoCodigo } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { TIPOS_CODIGO } from "@/lib/codigos-fisicos";
import { campo, rotulo } from "@/app/admin/_componentes/estilos";

// Empresas do seletor "Empresa", nas telas de criar e editar código.
export function listarOpcoesEmpresa() {
  return prisma.empresa.findMany({
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, slug: true, ativo: true },
  });
}

// Campos comuns à criação e à edição de um código físico.
export default function CamposCodigo({
  empresas,
  tipo = "DEDICADO",
  apelido,
  empresaId,
}: {
  empresas: Awaited<ReturnType<typeof listarOpcoesEmpresa>>;
  tipo?: TipoCodigo;
  apelido?: string | null;
  empresaId?: string | null;
}) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className={rotulo}>Tipo</span>
        <select name="tipo" defaultValue={tipo} className={campo}>
          {Object.entries(TIPOS_CODIGO).map(([valor, t]) => (
            <option key={valor} value={valor} className="bg-[#0C111D]">
              {t.nome} ({t.descricao})
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className={rotulo}>Apelido (opcional)</span>
        <input name="apelido" defaultValue={apelido ?? ""} maxLength={80} placeholder="Ex: P&C Variedades" className={campo} />
      </label>
      <label className="flex flex-col gap-1">
        <span className={rotulo}>Empresa (opcional)</span>
        {/* key: o <select> não segue mudanças de defaultValue; sem remontar, depois
            de "Desvincular" ele mostraria a empresa antiga e o próximo Salvar a revincularia. */}
        <select key={empresaId ?? ""} name="empresaId" defaultValue={empresaId ?? ""} className={campo}>
          <option value="" className="bg-[#0C111D]">Sem dono</option>
          {empresas.map((e) => (
            <option key={e.id} value={e.id} className="bg-[#0C111D]">
              {e.nome} (/{e.slug}){e.ativo ? "" : " · inativa"}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
