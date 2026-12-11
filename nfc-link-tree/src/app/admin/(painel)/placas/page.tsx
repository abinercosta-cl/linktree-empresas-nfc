import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import AcaoForm from "@/app/admin/_componentes/AcaoForm";
import { botaoPerigo, botaoPrimario, campo, card, rotulo } from "@/app/admin/_componentes/estilos";
import { atualizarPlaca, desvincularPlaca } from "@/app/admin/_acoes/placas";

type Placa = Awaited<ReturnType<typeof buscarPlacas>>[number];
type OpcaoEmpresa = { id: string; nome: string; ativo: boolean };

function buscarPlacas() {
  return prisma.placa.findMany({
    orderBy: { codigo: "asc" },
    include: { empresa: { select: { nome: true } } },
  });
}

function LinhaPlaca({ placa, empresas }: { placa: Placa; empresas: OpcaoEmpresa[] }) {
  return (
    <li className={`${card} p-4 flex flex-col gap-3`}>
      <p className="font-mono font-semibold tracking-widest">
        {placa.codigo}
        {placa.empresa && <span className="ml-2 font-sans font-normal tracking-normal text-sm text-slate-400">{placa.empresa.nome}</span>}
      </p>
      <AcaoForm action={atualizarPlaca} mensagemSucesso="Placa salva." className="grid gap-3 sm:grid-cols-[1fr_8rem_1.5fr_auto] sm:items-end">
        <input type="hidden" name="id" value={placa.id} />
        <label className="flex flex-col gap-1">
          <span className={rotulo}>Empresa</span>
          <select name="empresaId" defaultValue={placa.empresaId ?? ""} className={campo}>
            <option value="">Livre</option>
            {empresas.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
                {e.ativo ? "" : " (inativa)"}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={rotulo}>Rótulo</span>
          <input name="rotulo" defaultValue={placa.rotulo} required maxLength={40} className={campo} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={rotulo}>Destino</span>
          <input name="destinoUrl" type="url" defaultValue={placa.destinoUrl ?? ""} placeholder="https://..." className={campo} />
        </label>
        <button type="submit" className={botaoPrimario}>
          Salvar
        </button>
      </AcaoForm>
      {placa.empresaId && (
        <AcaoForm action={desvincularPlaca} confirmar={`Desvincular a placa ${placa.codigo}? Ela volta a mostrar "Placa não ativada".`}>
          <input type="hidden" name="id" value={placa.id} />
          <button type="submit" className={`${botaoPerigo} !py-1.5 text-xs`}>
            Desvincular
          </button>
        </AcaoForm>
      )}
    </li>
  );
}

export default async function PlacasPage() {
  // Só ADMIN gerencia placas; CLIENTE recebe 404.
  await exigirPapelAdmin();

  const [placas, empresas] = await Promise.all([
    buscarPlacas(),
    prisma.empresa.findMany({ orderBy: { nome: "asc" }, select: { id: true, nome: true, ativo: true } }),
  ]);
  const grupos = [
    { titulo: "Vinculadas", itens: placas.filter((p) => p.empresaId) },
    { titulo: "Livres", itens: placas.filter((p) => !p.empresaId) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Placas</h1>
        <p className="text-sm text-slate-400">
          Cada QR impresso abre /p/código. Com destino, leva para ele; sem destino, mostra &quot;Placa não ativada&quot;.
          Novas placas são criadas pelo script scripts/gerar-placas.ts.
        </p>
      </div>

      {placas.length === 0 && <p className={`${card} p-6 text-sm text-slate-400`}>Nenhuma placa gerada ainda.</p>}

      {grupos.map(
        (g) =>
          g.itens.length > 0 && (
            <section key={g.titulo} className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold tracking-tight">
                {g.titulo} <span className="text-sm font-normal text-slate-400">({g.itens.length})</span>
              </h2>
              <ul className="flex flex-col gap-3">
                {g.itens.map((placa) => (
                  <LinhaPlaca key={placa.id} placa={placa} empresas={empresas} />
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}
