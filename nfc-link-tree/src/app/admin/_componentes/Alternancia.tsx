"use client";

// Seletor segmentado (ex: filtro "Todos | Coringas livres", "Empresa cadastrada
// | Nova empresa"): botões com aria-pressed numa moldura só.
export default function Alternancia<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
  esticar = false,
}: {
  opcoes: readonly { valor: T; nome: string }[];
  valor: T;
  aoMudar: (valor: T) => void;
  rotulo: string;
  // Ocupa a largura toda, com as opções divididas por igual.
  esticar?: boolean;
}) {
  return (
    <div role="group" aria-label={rotulo} className="flex gap-1 rounded-xl border border-white/10 bg-white/[0.02] p-1">
      {opcoes.map((opcao) => (
        <button
          key={opcao.valor}
          type="button"
          aria-pressed={valor === opcao.valor}
          onClick={() => aoMudar(opcao.valor)}
          className={`min-h-11 md:min-h-9 rounded-lg px-3 text-sm transition-colors cursor-pointer ${esticar ? "flex-1" : ""} ${
            valor === opcao.valor ? "bg-white/[0.08] text-white" : "text-slate-400 hover:text-white"
          }`}
        >
          {opcao.nome}
        </button>
      ))}
    </div>
  );
}
