import { selo } from "@/app/admin/_componentes/estilos";

// Selo de status Ativo/Inativo das listas e telas de edição do painel.
export default function SeloAtivo({ ativo, rotulos = ["Ativo", "Inativo"] }: { ativo: boolean; rotulos?: [string, string] }) {
  return ativo ? (
    <span className={`${selo} border-emerald-500/30 bg-emerald-500/10 text-emerald-300`}>{rotulos[0]}</span>
  ) : (
    <span className={`${selo} border-white/10 bg-white/[0.04] text-slate-400`}>{rotulos[1]}</span>
  );
}
