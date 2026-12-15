import type { TipoCodigo } from "@prisma/client";
import { campo, rotulo } from "@/app/admin/_componentes/estilos";

export type OpcaoEmpresa = { id: string; nome: string; slug: string; ativo: boolean };

// Campos comuns à criação e à edição de um código físico.
export default function CamposCodigo({
  empresas,
  tipo = "DEDICADO",
  apelido,
  empresaId,
}: {
  empresas: OpcaoEmpresa[];
  tipo?: TipoCodigo;
  apelido?: string | null;
  empresaId?: string | null;
}) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className={rotulo}>Tipo</span>
        <select name="tipo" defaultValue={tipo} className={campo}>
          <option value="DEDICADO" className="bg-[#0C111D]">Dedicado (impresso para um cliente)</option>
          <option value="CORINGA" className="bg-[#0C111D]">Coringa (avulso, vinculado na venda)</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className={rotulo}>Apelido (opcional)</span>
        <input name="apelido" defaultValue={apelido ?? ""} maxLength={80} placeholder="Ex: P&C Variedades" className={campo} />
      </label>
      <label className="flex flex-col gap-1">
        <span className={rotulo}>Empresa (opcional)</span>
        <select name="empresaId" defaultValue={empresaId ?? ""} className={campo}>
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
