"use client";

import Link from "next/link";
import { useState } from "react";
import CampoBusca, { combinaBusca } from "./CampoBusca";
import SeloAtivo from "./SeloAtivo";
import { botaoSecundario, card } from "./estilos";

export type ItemEmpresa = {
  id: string;
  nome: string;
  slug: string;
  ativo: boolean;
  corPrimaria: string;
  totalLinks: number;
};

// Lista de empresas com busca no navegador, por nome ou slug.
export default function ListaEmpresas({ empresas }: { empresas: ItemEmpresa[] }) {
  const [busca, setBusca] = useState("");
  const visiveis = empresas.filter((e) => combinaBusca(busca, e.nome, e.slug));

  return (
    <div className="flex flex-col gap-3">
      <CampoBusca valor={busca} aoMudar={setBusca} rotulo="Buscar empresa por nome ou slug" />

      {visiveis.length === 0 ? (
        <div className={`${card} p-8 text-center text-sm text-slate-400`}>Nenhuma empresa encontrada.</div>
      ) : (
        <ul className="flex flex-col gap-3">
          {visiveis.map((empresa) => (
            <li key={empresa.id} className={`${card} p-4 flex items-center justify-between gap-3`}>
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-10 h-10 shrink-0 rounded-xl border border-white/10 flex items-center justify-center font-bold"
                  style={{ color: empresa.corPrimaria, backgroundColor: `${empresa.corPrimaria}1A` }}
                >
                  {empresa.nome.trim().charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex flex-col gap-1">
                  <p className="font-semibold truncate">{empresa.nome}</p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-xs font-mono text-slate-400 truncate">/{empresa.slug}</span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">{empresa.totalLinks} link(s)</span>
                    <SeloAtivo ativo={empresa.ativo} rotulos={["Ativa", "Inativa"]} />
                  </div>
                </div>
              </div>
              <Link href={`/admin/empresas/${empresa.id}/editar`} className={`${botaoSecundario} md:!py-1.5 text-xs shrink-0`}>
                Editar
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
