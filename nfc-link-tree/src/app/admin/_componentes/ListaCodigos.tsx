"use client";

import Link from "next/link";
import { useState } from "react";
import type { TipoCodigo } from "@prisma/client";
import CampoBusca, { combinaBusca } from "./CampoBusca";
import SeloAtivo from "./SeloAtivo";
import { botaoSecundario, card, selo } from "./estilos";

export type ItemCodigo = {
  id: string;
  codigo: string;
  tipo: TipoCodigo;
  tipoNome: string;
  apelido: string | null;
  ativo: boolean;
  empresa: { nome: string; ativo: boolean } | null;
};

type Filtro = "todos" | "coringasLivres";

const FILTROS: { valor: Filtro; nome: string }[] = [
  { valor: "todos", nome: "Todos" },
  { valor: "coringasLivres", nome: "Coringas livres" },
];

// Lista de códigos com busca e filtro feitos no navegador: são poucas dezenas
// de registros, já carregados pela página.
export default function ListaCodigos({ codigos }: { codigos: ItemCodigo[] }) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const visiveis = codigos.filter(
    (c) =>
      (filtro === "todos" || (c.tipo === "CORINGA" && !c.empresa)) &&
      combinaBusca(busca, c.codigo, c.apelido, c.empresa?.nome),
  );

  return (
    <div className="flex flex-col gap-3">
      <CampoBusca valor={busca} aoMudar={setBusca} rotulo="Buscar código, apelido ou empresa" />

      <div className="flex items-center justify-between gap-3">
        <div role="group" aria-label="Filtrar códigos" className="flex gap-1 rounded-xl border border-white/10 bg-white/[0.02] p-1">
          {FILTROS.map((f) => (
            <button
              key={f.valor}
              type="button"
              aria-pressed={filtro === f.valor}
              onClick={() => setFiltro(f.valor)}
              className={`min-h-11 md:min-h-9 rounded-lg px-3 text-sm transition-colors cursor-pointer ${
                filtro === f.valor ? "bg-white/[0.08] text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              {f.nome}
            </button>
          ))}
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {visiveis.length} de {codigos.length}
        </span>
      </div>

      {visiveis.length === 0 ? (
        <div className={`${card} p-8 text-center text-sm text-slate-400`}>
          {filtro === "coringasLivres" && !busca ? "Nenhum coringa livre." : "Nenhum código encontrado."}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {visiveis.map((c) => (
            <li key={c.id} className={`${card} p-4 flex items-center justify-between gap-3`}>
              <div className="min-w-0 flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <p className="font-mono font-semibold truncate">{c.codigo}</p>
                  <span
                    className={`${selo} ${
                      c.tipo === "CORINGA"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                        : "border-white/10 bg-white/[0.04] text-slate-300"
                    }`}
                  >
                    {c.tipoNome}
                  </span>
                  <SeloAtivo ativo={c.ativo} />
                </div>
                <p className="text-sm text-slate-400 truncate">
                  {c.empresa ? (
                    <span className="text-slate-200">
                      {c.empresa.nome}
                      {!c.empresa.ativo && " (inativa)"}
                    </span>
                  ) : (
                    <span>Sem dono</span>
                  )}
                  {c.apelido && ` · ${c.apelido}`}
                </p>
              </div>
              <Link href={`/admin/codigos/${c.id}/editar`} className={`${botaoSecundario} md:!py-1.5 text-xs shrink-0`}>
                Editar
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
