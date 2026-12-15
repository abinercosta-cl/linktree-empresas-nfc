import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import { getSiteUrl } from "@/lib/site-url";
import AcaoForm from "@/app/admin/_componentes/AcaoForm";
import BotaoCopiar from "@/app/admin/_componentes/BotaoCopiar";
import CamposCodigo, { listarOpcoesEmpresa } from "@/app/admin/_componentes/CamposCodigo";
import SeloAtivo from "@/app/admin/_componentes/SeloAtivo";
import { LINKS_CODIGO } from "@/lib/codigos-fisicos";
import { botaoPerigo, botaoPrimario, botaoSecundario, campo, card, rotulo } from "@/app/admin/_componentes/estilos";
import { alternarAtivoCodigo, atualizarCodigo, desvincularCodigo } from "@/app/admin/_acoes/codigos";

export default async function EditarCodigoPage({ params }: { params: Promise<{ id: string }> }) {
  // Só ADMIN edita códigos; CLIENTE recebe 404.
  await exigirPapelAdmin();
  const { id } = await params;

  const [codigo, empresas] = await Promise.all([
    prisma.codigoFisico.findUnique({ where: { id }, include: { empresa: { select: { nome: true, ativo: true } } } }),
    listarOpcoesEmpresa(),
  ]);
  if (!codigo) notFound();

  const base = `${getSiteUrl()}/r/${codigo.codigo}`;
  const urls = [
    { titulo: "Tag NFC (página da empresa)", url: base },
    { titulo: "QR de avaliação no Google", url: `${base}/google` },
    { titulo: "QR do Instagram", url: `${base}/instagram` },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/codigos" className="text-xs text-slate-400 hover:text-white">
            ← Voltar para códigos físicos
          </Link>
          <h1 className="text-2xl font-bold tracking-tight mt-1 font-mono">{codigo.codigo}</h1>
          <p className="text-sm text-slate-400">
            {codigo.empresa ? `Vinculado a ${codigo.empresa.nome}${codigo.empresa.ativo ? "" : " (empresa inativa)"}` : "Sem dono"}
            {" · "}
            <SeloAtivo ativo={codigo.ativo} />
          </p>
        </div>
        <AcaoForm
          action={alternarAtivoCodigo}
          confirmar={
            codigo.ativo
              ? "Desativar este código? A plaquinha passa a mostrar \"não configurado\"."
              : "Ativar este código? A plaquinha volta a redirecionar."
          }
          className="flex flex-col items-end gap-2"
        >
          <input type="hidden" name="id" value={codigo.id} />
          <button type="submit" className={codigo.ativo ? botaoPerigo : botaoSecundario}>
            {codigo.ativo ? "Desativar" : "Ativar"}
          </button>
        </AcaoForm>
      </div>

      <section className={`${card} p-6 flex flex-col gap-3`}>
        <h2 className="text-lg font-semibold tracking-tight">Links para imprimir e gravar</h2>
        <p className="text-sm text-slate-400">Fixos: não mudam ao trocar empresa ou links.</p>
        <ul className="flex flex-col gap-2">
          {urls.map((u) => (
            <li key={u.url} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
              <div className="min-w-0">
                <p className={rotulo}>{u.titulo}</p>
                <p className="font-mono text-sm break-all">{u.url}</p>
              </div>
              <BotaoCopiar texto={u.url} />
            </li>
          ))}
        </ul>
      </section>

      <AcaoForm action={atualizarCodigo} mensagemSucesso="Código salvo." className={`${card} p-6 flex flex-col gap-5`}>
        <input type="hidden" name="id" value={codigo.id} />
        <CamposCodigo empresas={empresas} tipo={codigo.tipo} apelido={codigo.apelido} empresaId={codigo.empresaId} />
        <label className="flex flex-col gap-1">
          <span className={rotulo}>Link de avaliação no Google</span>
          {/* key: remonta quando o valor salvo muda fora deste formulário (ex: Desvincular),
              senão um campo já editado manteria o link antigo e o próximo Salvar o regravaria. */}
          <input
            key={codigo.linkGoogleAvaliacao ?? ""}
            name="linkGoogleAvaliacao"
            type="url"
            defaultValue={codigo.linkGoogleAvaliacao ?? ""}
            placeholder="https://g.page/r/..."
            className={campo}
          />
          <span className="text-xs text-slate-500">Aceita {LINKS_CODIGO.google.dominios.join(", ")}.</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className={rotulo}>Link do Instagram</span>
          <input
            key={codigo.linkInstagram ?? ""}
            name="linkInstagram"
            type="url"
            defaultValue={codigo.linkInstagram ?? ""}
            placeholder="https://www.instagram.com/perfil"
            className={campo}
          />
        </label>
        <button type="submit" className={`${botaoPrimario} self-start`}>
          Salvar
        </button>
      </AcaoForm>

      {(codigo.empresaId || codigo.linkGoogleAvaliacao || codigo.linkInstagram) && (
        <AcaoForm
          action={desvincularCodigo}
          confirmar={`Desvincular ${codigo.codigo}? Empresa e links são apagados e a plaquinha volta a mostrar "não configurado".`}
        >
          <input type="hidden" name="id" value={codigo.id} />
          <button type="submit" className={`${botaoPerigo} !py-1.5 text-xs`}>
            Desvincular (liberar para outro cliente)
          </button>
        </AcaoForm>
      )}
    </div>
  );
}
