"use client";

import { SearchIcon } from "@/components/Icons";
import { semAcento } from "@/lib/codigo-formato";
import { campo } from "./estilos";

// Compara sem diferenciar maiúsculas nem acentos: "cafe" encontra "Café".
export function normalizarBusca(texto: string): string {
  return semAcento(texto).toLowerCase().trim();
}

export function combinaBusca(busca: string, ...campos: (string | null | undefined)[]): boolean {
  const termo = normalizarBusca(busca);
  if (!termo) return true;
  return campos.some((c) => c && normalizarBusca(c).includes(termo));
}

export default function CampoBusca({
  valor,
  aoMudar,
  rotulo,
}: {
  valor: string;
  aoMudar: (valor: string) => void;
  rotulo: string;
}) {
  return (
    <label className="relative block">
      <span className="sr-only">{rotulo}</span>
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
      <input
        type="search"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={rotulo}
        enterKeyHint="search"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={`${campo} pl-10`}
      />
    </label>
  );
}
