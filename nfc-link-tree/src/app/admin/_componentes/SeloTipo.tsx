import type { TipoCodigo } from "@prisma/client";
import { selo } from "./estilos";

// Selo Coringa/Dedicado dos códigos físicos. `nome` vem de TIPOS_CODIGO, montado
// no servidor (lib/codigos-fisicos.ts importa o Prisma e não vai para o navegador).
export default function SeloTipo({ tipo, nome }: { tipo: TipoCodigo; nome: string }) {
  return (
    <span
      className={`${selo} ${
        tipo === "CORINGA" ? "border-amber-500/30 bg-amber-500/10 text-amber-300" : "border-white/10 bg-white/[0.04] text-slate-300"
      }`}
    >
      {nome}
    </span>
  );
}
